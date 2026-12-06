from __future__ import annotations

from dataclasses import dataclass
from typing import Sequence

import numpy as np
from scipy.linalg import expm

from kinetics import Array, Feng, Rates, Run, SampledInput, solve


@dataclass(frozen=True)
class Parcellation:
    id: str
    version: str
    space: str
    parcels: tuple[int, ...]  # ordered NIfTI label codes, background 0 excluded

    def __post_init__(self) -> None:
        if (not all((self.id, self.version, self.space)) or self.space == "unmapped"
            or not self.parcels or any(type(p) is not int or p <= 0 for p in self.parcels)
            or len(set(self.parcels)) != len(self.parcels)):
            raise ValueError("A mapped, versioned parcellation with unique parcel labels is required")


def diffuse(atlas: Parcellation, weights: Array, initial: Array, years: Array,
            diffusion_per_year: float) -> Array:
    """Symmetric graph diffusion; output [visit, parcel], with baseline at year zero."""
    n = len(atlas.parcels)
    if (weights.shape != (n, n) or initial.shape != (n,) or years.ndim != 1 or not len(years)
        or not all(np.isfinite(x).all() for x in (weights, initial, years))
        or np.any(weights < 0) or np.any(initial < 0) or np.any(years < 0)
        or not np.array_equal(weights, weights.T) or np.any(weights.diagonal() != 0)
        or np.any(np.diff(years) <= 0) or not 0 <= diffusion_per_year < np.inf):
        raise ValueError("Invalid aligned graph, baseline or visit grid")
    laplacian = np.diag(weights.sum(axis=1)) - weights
    return np.stack([expm(-year * diffusion_per_year * laplacian) @ initial for year in years])


def snapshot(atlas: Parcellation, burden: Array, baseline: Sequence[Rates],
             gain: Array, times: Sequence[float],
             arterial: Feng | SampledInput = Feng()) -> tuple[Run, ...]:
    """Map a frozen disease state into hypothetical parcel-level 2TCM runs."""
    n = len(atlas.parcels)
    if (len(baseline) != n or burden.shape != (n,) or gain.shape != (n,)
        or not np.isfinite(burden).all() or not np.isfinite(gain).all()
        or np.any(burden < 0) or np.any(gain < 0)):
        raise ValueError("Snapshot arrays must match the declared parcel order")
    return tuple(solve(Rates.model_validate({
        **rates.model_dump(), "k3": rates.k3 + float(rates.k4 * local_gain * local_burden)
    }), times, arterial) for rates, local_gain, local_burden in zip(baseline, gain, burden))


def mix_tacs(mixing: Array, activity: Array) -> Array:
    """Forward mixing [measured ROI, source parcel] × [source parcel, frame]."""
    if (mixing.ndim != 2 or activity.ndim != 2 or mixing.shape[1] != activity.shape[0]
        or not np.isfinite(mixing).all() or not np.isfinite(activity).all()
        or np.any(mixing < 0) or np.any(activity < 0) or np.any(mixing.sum(axis=1) > 1 + 1e-12)):
        raise ValueError("Invalid forward mixing matrix or activity")
    return mixing @ activity
