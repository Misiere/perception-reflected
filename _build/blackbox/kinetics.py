from __future__ import annotations

from dataclasses import dataclass
from typing import Callable, Literal, Sequence

import numpy as np
from numpy.typing import NDArray
from pydantic import BaseModel, ConfigDict, Field
from scipy.integrate import solve_ivp

Array = NDArray[np.float64]
Window = tuple[float, float]


class Rates(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, frozen=True, allow_inf_nan=False)

    K1: float = Field(gt=0)
    k2: float = Field(gt=0)
    k3: float = Field(ge=0)
    k4: float = Field(gt=0)
    vb: float = Field(ge=0, lt=1)

    @property
    def vt(self) -> float:
        return self.K1 / self.k2 * (1 + self.k3 / self.k4)


@dataclass(frozen=True)
class Feng:
    parent90: float = 0.173
    floor: float = 0.1
    terminal: float = 0.005
    vascular: Literal["total_plasma_proxy", "legacy_parent_proxy"] = "total_plasma_proxy"

    def __post_init__(self) -> None:
        if not (0 <= self.floor < self.parent90 < 1 and 0 < self.terminal <= 0.1191):
            raise ValueError("Invalid parent or terminal-slope parameters")
        if self.vascular not in {"total_plasma_proxy", "legacy_parent_proxy"}:
            raise ValueError("Invalid vascular proxy")

    def __call__(self, t: float) -> tuple[float, float]:
        beta = -np.log((self.parent90 - self.floor) / (1 - self.floor)) / 90
        total = (
            851.1225 * t * np.exp(-4.1339 * t)
            - 21.8798 * np.exp(-0.1191 * t) * np.expm1(-(4.1339 - 0.1191) * t)
            - 20.8113 * np.exp(-self.terminal * t) * np.expm1(-(4.1339 - self.terminal) * t)
        )
        cp = total * (self.floor + (1 - self.floor) * np.exp(-beta * t))
        return float(cp), float(cp if self.vascular == "legacy_parent_proxy" else total)


@dataclass(frozen=True)
class SampledInput:
    """Parent-corrected arterial plasma and total radiolabeled whole blood."""
    time: tuple[float, ...]
    samples: tuple[tuple[float, float], ...]

    def __post_init__(self) -> None:
        t, y = np.asarray(self.time), np.asarray(self.samples)
        if (t.ndim != 1 or len(t) < 2 or y.shape != (len(t), 2)
            or not np.isfinite(t).all() or not np.isfinite(y).all()
            or t[0] != 0 or np.any(np.diff(t) <= 0) or np.any(y < 0)):
            raise ValueError("Invalid sampled arterial input")

    def __call__(self, t: float) -> tuple[float, float]:
        if not 0 <= t <= self.time[-1]:
            raise ValueError("Arterial input extrapolation is disabled")
        y = np.asarray(self.samples)
        return float(np.interp(t, self.time, y[:, 0])), float(np.interp(t, self.time, y[:, 1]))


@dataclass(frozen=True)
class Run:
    times: Array
    compartment: Array  # [time, free_or_bound]
    pet: Array
    cumulative: Array
    delivered_minus_efflux: Array
    vt: float
    evaluate: Callable[[Array], Array]

    def frame_means(self, windows: Sequence[Window]) -> Array:
        edges = np.asarray(windows, dtype=float)
        if (edges.ndim != 2 or edges.shape[1] != 2 or not np.isfinite(edges).all()
            or np.any(edges[:, 0] < 0) or np.any(edges[:, 1] > self.times[-1])
            or np.any(edges[:, 1] <= edges[:, 0])):
            raise ValueError("Invalid frame boundaries")
        a, b = edges.T
        return (self.evaluate(b)[2] - self.evaluate(a)[2]) / (b - a)


def solve(
    rates: Rates, times: Sequence[float], arterial: Feng | SampledInput = Feng(), *,
    delay_min: float = 0, method: Literal["DOP853", "Radau"] = "DOP853",
    rtol: float = 1e-9, atol: float = 1e-10,
) -> Run:
    t = np.asarray(times, dtype=float)
    if (t.ndim != 1 or len(t) < 2 or not np.isfinite(t).all() or t[0] != 0
        or np.any(np.diff(t) <= 0) or not np.isfinite(delay_min) or delay_min < 0
        or method not in {"DOP853", "Radau"} or not (0 < atol <= 1e-4 and 0 < rtol <= 1e-4)
        or not (0 < rates.vt < np.inf)):
        raise ValueError("Invalid integration settings")
    end = t[-1]
    if isinstance(arterial, SampledInput) and end - delay_min > arterial.time[-1]:
        raise ValueError("Acquisition exceeds arterial input coverage")

    def input_at(s: float) -> tuple[float, float]:
        return (0.0, 0.0) if s < delay_min else arterial(s - delay_min)

    def rhs(s: float, y: Array) -> list[float]:
        f, b = y[:2]
        cp, wb = input_at(s)
        net = rates.K1 * cp - rates.k2 * f
        transfer = rates.k3 * f - rates.k4 * b
        pet = (1 - rates.vb) * (f + b) + rates.vb * wb
        return [net - transfer, transfer, pet, net]

    knots = [delay_min, delay_min + 2]
    if isinstance(arterial, SampledInput):
        knots += [tau + delay_min for tau in arterial.time]
    cuts = sorted({0.0, end, *(k for k in knots if 0 < k < end)})
    state = np.zeros(4)
    segments = []
    for a, b in zip(cuts[:-1], cuts[1:]):
        if b <= delay_min:
            segments.append((a, b, None))
            continue
        result = solve_ivp(
            rhs, (a, b), state, method=method, dense_output=True, rtol=rtol, atol=atol,
            max_step=0.05 if a < delay_min + 2 else 2.0,
        )
        if not result.success or result.sol is None:
            raise RuntimeError(result.message)
        state = result.y[:, -1]
        segments.append((a, b, result.sol))

    def evaluate(x: Array) -> Array:
        output = np.zeros((4, len(x)))
        for a, b, interpolator in segments:
            mask = (x >= a) & (x <= b)
            if interpolator is not None and mask.any():
                output[:, mask] = interpolator(x[mask])
        return output

    y = evaluate(t)
    pet = (1 - rates.vb) * (y[0] + y[1]) + rates.vb * np.array([input_at(s)[1] for s in t])
    if not np.isfinite(y).all() or not np.isfinite(pet).all() or np.min(y[:2]) < -100 * atol:
        raise RuntimeError("Nonfinite or materially negative model solution")
    return Run(t, y[:2].T, pet, y[2], y[3], rates.vt, evaluate)


def suvr(target: Run, reference: Run, windows: Sequence[Window]) -> Array:
    denominator = reference.frame_means(windows)
    if np.any(denominator <= 0):
        raise ValueError("Reference window has zero activity")
    ratio = target.frame_means(windows) / denominator
    if not np.isfinite(ratio).all() or np.any(ratio < 0):
        raise ValueError("Unresolved SUVR")
    return ratio


def jacobian(predict: Callable[[Array], Array], x: Array, step: float = 1e-3) -> Array:
    """Central differences in declared transformed coordinates."""
    if x.ndim != 1 or not np.isfinite(x).all() or not np.isfinite(step) or step <= 0:
        raise ValueError("Invalid Jacobian inputs")
    columns = []
    for offset in np.eye(len(x)) * step:
        columns.append((predict(x + offset) - predict(x - offset)) / (2 * step))
    j = np.column_stack(columns)
    if not np.isfinite(j).all():
        raise ValueError("Nonfinite derivative")
    return j


@dataclass(frozen=True)
class Identifiability:
    singular_values: Array
    rank: int
    condition: float
    covariance: Array | None
    log_ratio_sd: float | None


def diagnose(j: Array, covariance: Array, cutoff: float = 1e-6, *,
             log_ratio_indices: tuple[int, int] | None = None) -> Identifiability:
    """Whitened local information. Column order is determined by the caller."""
    if (j.ndim != 2 or not j.size or not np.isfinite(j).all()
        or covariance.shape != (j.shape[0], j.shape[0]) or not np.isfinite(covariance).all()
        or not np.allclose(covariance, covariance.T) or not 0 < cutoff < 1):
        raise ValueError("Invalid Jacobian, covariance or cutoff")
    white = np.linalg.solve(np.linalg.cholesky(covariance), j)
    _, s, vt = np.linalg.svd(white, full_matrices=False)
    rank = int(np.count_nonzero(s > cutoff * s[0]))
    if rank < j.shape[1]:
        return Identifiability(s, rank, np.inf, None, None)
    cov = (vt.T / s**2) @ vt
    sd = None
    if log_ratio_indices is not None:
        i, k = log_ratio_indices
        if not (0 <= i < j.shape[1] and 0 <= k < j.shape[1] and i != k):
            raise ValueError("Invalid log-ratio column indices")
        sd = float(np.sqrt(max(0.0, cov[i, i] + cov[k, k] - 2 * cov[i, k])))
    return Identifiability(s, rank, float(s[0] / s[-1]), cov, sd)


def propagate(predict: Callable[[Array], Array], mean: Array, covariance: Array, *,
              draws: int = 2000, seed: int = 2026) -> Array:
    """Rows are pointwise 2.5%, 50%, 97.5% quantiles in prediction order."""
    if (draws < 2 or mean.ndim != 1 or covariance.shape != (len(mean), len(mean))
        or not np.isfinite(mean).all() or not np.isfinite(covariance).all()
        or not np.allclose(covariance, covariance.T)):
        raise ValueError("Invalid Monte Carlo configuration")
    rng = np.random.default_rng(seed)
    samples = rng.multivariate_normal(mean, covariance, size=draws, check_valid="raise")
    values = np.stack([predict(point) for point in samples])
    if not np.isfinite(values).all():
        raise ValueError("Nonfinite Monte Carlo prediction")
    return np.quantile(values, [0.025, 0.5, 0.975], axis=0)
