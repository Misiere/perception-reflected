import json
import sys
from copy import deepcopy
from pathlib import Path

import numpy as np
from jsonschema import ValidationError
from scipy.linalg import expm

from kinetics import Feng, Rates, SampledInput, diagnose, jacobian, propagate, solve, suvr
from spatial import Parcellation, diffuse, mix_tacs, snapshot
from validate_record import WINDOWS, validate_record


def rejected(function, errors=(ValueError, ValidationError)):
    try:
        function()
    except errors:
        return
    raise AssertionError("Invalid input accepted")


def main(path: Path):
    fixtures = json.loads(path.read_text(encoding="utf-8"))
    example = fixtures["example"]
    validate_record(example, replay=True)
    for key, value in [("dvr", 50), ("k3_over_k4", "1.32"), ("vt_target", float("nan"))]:
        corrupted = deepcopy(example)
        corrupted["metrics"][key] = value
        rejected(lambda: validate_record(corrupted))
    t = np.array([0, 0.05, 0.15, 0.3, 0.5, 1, 2, 3, 8, 30, 90, 130, 180, 210])
    constant = SampledInput((0,210), ((3,5),(3,5)))
    p = Rates.model_validate(example["target"]["rates"])
    run = solve(p, t, constant)
    A = np.array([[-p.k2-p.k3,p.k4],[p.k3,-p.k4]])
    background = np.linalg.solve(A, [-3*p.K1,0])
    exact = np.stack([(np.eye(2)-expm(s*A)) @ background for s in t])
    np.testing.assert_allclose(run.compartment, exact, atol=3e-8, rtol=1e-8)
    np.testing.assert_allclose(run.pet, (1-p.vb)*exact.sum(axis=1)+p.vb*5, atol=3e-8)
    a, b = 0.23, 5.42
    integral = (b-a)*background - np.linalg.solve(A, (expm(b*A)-expm(a*A))@background)
    np.testing.assert_allclose(run.frame_means([(a,b)]),
                               [(1-p.vb)*integral.sum()/(b-a)+p.vb*5], atol=3e-8)
    no_bind = p.model_copy(update={"k3":0.0})
    delayed = solve(no_bind, t, constant, delay_min=0.27)
    np.testing.assert_allclose(delayed.compartment[:,0],
                               3*p.K1/p.k2*(-np.expm1(-p.k2*np.maximum(t-0.27,0))), atol=2e-8)
    np.testing.assert_equal(delayed.compartment[:,1], 0)

    max_gap = 0.0
    for row in fixtures["rows"]:
        options = {k:v for k,v in row["input"].items() if k not in {"kind","delay_min"}}
        arterial = Feng(**options)
        target = solve(Rates.model_validate(row["rates"]), t, arterial)
        reference = solve(Rates.model_validate(row["refRates"]), t, arterial)
        np.testing.assert_allclose(target.compartment.sum(axis=1), target.delivered_minus_efflux, atol=2e-9)
        actual = suvr(target, reference, WINDOWS)
        max_gap = max(max_gap, float(np.max(np.abs(actual-row["values"]))))
    assert max_gap < 2e-5, max_gap
    np.testing.assert_allclose(solve(p,t).pet, solve(p,t,method="Radau").pet, atol=1e-7, rtol=1e-7)
    rejected(lambda: solve(p,[0,211],constant))
    rejected(lambda: run.frame_means([(9,1)]))
    rejected(lambda: suvr(run,solve(p,t,delay_min=201),WINDOWS))

    frame_edges = np.array([0,.25,.5,1,2,3,5,8,12,20,30,40,50,80,85,90,95,100,110,120,130])
    frames = list(zip(frame_edges[:-1],frame_edges[1:]))
    frames.remove((50,80))
    ids = ("K1","k2","k3","k4")
    x = np.log([getattr(p,k) for k in ids])

    def prediction(z):
        perturbed = Rates.model_validate({**dict(zip(ids,np.exp(z))),"vb":p.vb})
        return solve(perturbed,t).frame_means(frames)

    means = prediction(x)
    covariance = np.diag((0.05*means+0.03)**2)
    j = jacobian(prediction,x)
    np.testing.assert_allclose(j,jacobian(prediction,x,step=5e-4),atol=1e-5,rtol=2e-5)
    ref = Rates.model_validate(example["reference"]["rates"])
    parent_sweep = []
    for parent90 in [0.103, 0.173, 0.243]:
        arterial = Feng(parent90=parent90)
        parent_sweep.append(suvr(solve(p,t,arterial), solve(ref,t,arterial), WINDOWS))
    assert np.ptp(parent_sweep, axis=0).max() > 0.001

    perturbed = p.model_copy(update={"k3": 1.25*p.k3, "k4": 1.25*p.k4})
    assert abs(perturbed.vt - p.vt) < 1e-12
    assert np.max(np.abs(suvr(solve(perturbed,t), solve(ref,t), WINDOWS) - parent_sweep[1])) > 0.001
    broken_replay = deepcopy(example)
    broken_replay["metrics"]["windows"][0]["suvr"] += 0.1
    rejected(lambda: validate_record(broken_replay, replay=True))

    result = diagnose(j,covariance,log_ratio_indices=(2,3))
    assert result.rank == 4 and result.covariance is not None
    assert result.log_ratio_sd < min(np.sqrt(result.covariance[2,2]),np.sqrt(result.covariance[3,3]))
    assert diagnose(j[-3:],covariance[-3:,-3:]).covariance is None
    np.testing.assert_equal(propagate(lambda z:z,x,np.zeros((4,4)),draws=30),np.tile(x,(3,1)))
    atlas = Parcellation("fixture","1","native_fixture",(2,7))
    w = np.array([[0.,1.],[1.,0.]])
    disease = diffuse(atlas,w,np.array([1.,0.]),np.array([0.,1.]),0.5)
    np.testing.assert_allclose(disease.sum(axis=1),1)
    assert 0 < disease[1,1] < 0.5
    assert snapshot(atlas,disease[1],[p,p],np.ones(2),t)[1].vt > p.vt
    np.testing.assert_equal(mix_tacs(np.eye(2),np.ones((2,4))),np.ones((2,4)))
    print(f"Max absolute JS–SciPy SUVR gap across {len(fixtures['rows'])*len(WINDOWS)} windows: {max_gap:.3g}")
    print(f"Synthetic dynamic Jacobian rank {result.rank}; condition {result.condition:.3g}; "
          f"log(k3/k4) SD {result.log_ratio_sd:.3g}")
    print("Passed analytical, balance, solver parity, diagnostics, graph and schema checks.")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
