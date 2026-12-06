# Black Box kinetic model and evidence registry

## 1. Module interfaces

| Boundary | Inputs | Outputs and validation |
|---|---|---|
| Kinetic solver | K1 in mL plasma/cm³ extravascular tissue/min, k2–k4 in min⁻¹, vascular volume fraction vb, arterial input and delay, finite strictly ascending time samples starting at zero | Per region, times [T], tissue compartments [T,2] ordered free/nondisplaceable then bound, observed PET [T], cumulative activity [T], tissue distribution volume, frame means [W]. Reject nonfinite parameters, K1/k2/k4 ≤ 0, k3 < 0, vb outside [0,1), windows outside acquisition, empty reference activity, or failed integration. The browser uses a fixed 0.05-min grid and a 210-min horizon. |
| Spatial and progression | Ordered versioned parcellation; optional aligned nonnegative symmetric connectivity [R,R]; baseline latent burden [R]; years [V]; parcel-aligned baseline rates and gain [R]; optional forward resolution matrix [M,R] | Disease trajectories [V,R]; one frozen kinetic snapshot yields [R,T,2] tissue and [R,T] observed activity when stacked in parcel order. Optional mixing yields measured [M,T]. A shape check complements explicit alignment by parcel IDs. A crosswalk must be independently justified. |
| UI and state | Preset or custom rates, group/reference, binding and flow scenario multipliers, vascular convention and parent anchor; active window and independent acquisition cursor; display atlas and optional ordinal stage | Curves, window values, validated-record format and explanatory sources. Invalid kinetics clears the chart and disables export. Window changes and cursor progression reuse solved curves. Input changes replace the cached immutable-by-convention run. The registry is a separate static tool opened in a same-origin modal frame. |

Regional preset IDs refer to Barret's Hammers-derived aggregates. The display viewer can load different atlases. Kinetic records mark preset coordinates as unmapped. For a mapped entry, store the version in the parcellation identifier, integer NIfTI label codes excluding background, a specific template/native space identifier, and RAS+ world coordinates in mm when a valid point exists. In a spatial pipeline, a voxel index is zero-based and transformed by the selected NIfTI affine in homogeneous coordinates. Require explicit sform/qform provenance, matching orientation and template version, and visual QC of registration. Resample labels by nearest neighbor and record the transform and interpolation when projecting scalar maps. Do not average voxel DVR or SUVR to form a regional ratio. Aggregate valid, volume-weighted TACs before division and preserve each denominator definition.

## 2. Kinetics, integration, and uncertainty

Let \(t\) be minutes since injection and \(r\) index a single region. \(F_r(t)\) and \(B_r(t)\) are extravascular concentrations in activity/cm³. \(C_P(t)\) is metabolite-corrected arterial plasma concentration and \(C_{WB}(t)\) is total radioactivity concentration in arterial whole blood, both in activity/mL. Use a common decay-correction convention and time origin for inputs and PET. In the browser the common concentration scale is arbitrary. Initial tissue concentrations are zero. The model is

$$
\begin{aligned}
\dot F_r&=K_{1r} C_P(t-\delta_r)-(k_{2r}+k_{3r})F_r+k_{4r}B_r,\\
\dot B_r&=k_{3r}F_r-k_{4r}B_r,\\
C_{\mathrm{T},r}&=F_r+B_r,\\
Y_r(t)&=(1-v_{br})C_{\mathrm{T},r}(t)+v_{br}C_{WB}(t-\delta_r),\\
\dot I_r&=Y_r(t),\quad I_r(0)=0 .
\end{aligned}
$$

Here \(K_{1r}\) is delivery, \(k_{2r}\) efflux, \(k_{3r}\) association into the fitted bound compartment, \(k_{4r}\) release, \(v_{br}\) the vascular fraction, \(\delta_r\ge0\) an input-arrival delay in minutes, \(Y_r\) measured PET, and \(I_r\) its cumulative integral. Both inputs are zero before arrival. Sampled input uses linear interpolation between measured knots, with no extrapolation after the last knot. Tracer binding, off-target signal and model mismatch all affect fitted rates. The net tissue mass balance is \(d(F_r+B_r)/dt=K_{1r}C_P(t-\delta_r)-k_{2r}F_r\). Exchange cancels. With zero delivery and efflux, the tissue total is conserved, independent of the vascular observation term.

For window \([a,b]\), define \(A_r(a,b)=I_r(b)-I_r(a)\), frame mean \(A_r(a,b)/(b-a)\) and \(\mathrm{SUVR}_{r,q}(a,b)=A_r(a,b)/A_q(a,b)\), with reference \(q\) and positive reference integral. With frames, use exposure durations on a common support and omit unobserved time. Reject a window with incomplete coverage for empirical benchmarking or explicitly model and report the missing intervals. Ratios at individual time points and means of framewise ratios target different quantities.

For the stable linear tissue system driven by constant positive plasma concentration, the steady-state extravascular tissue-to-plasma ratio is

$$
V_{T,r}=\frac{K_{1r}}{k_{2r}}\left(1+\frac{k_{3r}}{k_{4r}}\right),\quad
\mathrm{DVR}_{r,q}=\frac{V_{T,r}}{V_{T,q}},\quad
\mathrm{BP}_{\mathrm{ND,ref}}=\mathrm{DVR}_{r,q}-1
$$

where the last equality has the physiological interpretation of specific binding potential only if reference-specific binding is negligible and target/reference nondisplaceable volumes match. The local modeled compartment ratio is \(\mathrm{BP}_{\mathrm{ND,2TCM},r}=k_{3r}/k_{4r}\), under a valid specific binding compartment interpretation. The cerebellar preset is a fitted two-tissue reference with a nonzero fitted ratio. The UI therefore reports DVR−1 and target k3/k4 separately. The vascular term does not enter tissue \(V_T\).

### Synthetic arterial input

For elapsed input time \(u=t-\delta_r\ge 0\), the code uses

$$
P(u)=(851.1225u-21.8798-20.8113)e^{-4.1339u}
 +21.8798e^{-0.1191u}+20.8113e^{-\lambda u},\quad
f(u)=f_\infty+(1-f_\infty)e^{-\beta u},\quad
\beta=-\frac{1}{90}\log\left(\frac{f_{90}-f_\infty}{1-f_\infty}\right).
$$

\(P\) is synthetic total plasma, \(C_P=Pf\), \(f_{90}=0.173\), \(f_\infty=0.10\), \(\lambda=0.005\) min⁻¹. The first coefficient has units of concentration/min, the next two amplitudes concentration, and exponents use min⁻¹. Valid settings satisfy \(0\le f_\infty<f_{90}<1\) and \(0<\lambda\le0.1191\). The published parent fraction is a cohort measurement at 90 min (SD 0.070, n=16). The floor, bolus coefficients and terminal slope are synthetic choices. Feng developed the input family using FDG. The default sets synthetic whole blood equal to total plasma as a unit-ratio proxy. The legacy switch uses \(C_{WB}=C_P\) for compatibility. Both proxies are replaced by independently measured whole blood in research replay. [Barret et al.](https://doi.org/10.2967/jnumed.116.182881) · [Feng et al.](https://doi.org/10.1016/0020-7101(93)90049-C)

### Numerical and statistical conventions

- The browser integrates F, B and cumulative PET together with classical RK4. The 0.05-min step and bounds \(K_1\le10\), \(k_2+k_3+k_4\le10\) min⁻¹ are numerical limits of the interactive implementation. The trace bound keeps the negative tissue eigenvalues within RK4's real-axis stability interval. Very small k2 or k4 can still produce sensitive steady-state estimates. The grid is evaluated at midpoints for RK stages. Delayed arrivals split the first active step. The Python solver uses dense DOP853 output, with max step 0.05 min in the first two minutes after arrival and 2 min later, rtol \(10^{-9}\) and atol \(10^{-10}\) in the declared units of each state. It splits at arrival and sampled input knots. Radau is available for disparate time scales. Recheck convergence under tighter tolerances and time-grid refinement with noisy or high-dynamic-range data. [SciPy solve_ivp documentation](https://docs.scipy.org/doc/scipy/reference/generated/scipy.integrate.solve_ivp.html)
- The model UI is deterministic. TAC residuals for validation are observed frame means minus model frame means after matched decay, normalization and reconstruction conventions. Given a positive-definite \(N\times N\) frame-error covariance \(\Sigma\), use Gaussian generalized least squares as a summary-data likelihood. For actual list-mode/sinogram counts, a Poisson likelihood requires a calibrated forward model including background and correction factors. Use repeat or resampling data for \(\Sigma\) when available, including common reference and normalization uncertainty. A synthetic diagonal noise law belongs only to a stated test scenario.
- For transformed parameters \(\theta\in\mathbb R^p\), compute frame-mean Jacobian \(J_{ij}=\partial\mu_i/\partial\theta_j\) using central differences, with \(\mu_i\) the predicted mean for frame \(i\). Use logs for positive rates and bounded transforms for vb and parent settings. At k3=0 compare the nested 1TCM or use one-sided differences for boundary diagnostics. Whiten \(J\) using the Cholesky factor of \(\Sigma\) and report singular values, effective rank at relative threshold \(10^{-6}\), and condition number. A full-rank local approximation gives \(V=(J^\top\Sigma^{-1}J)^{-1}\). The variance of log(k3/k4) is \(V_{33}+V_{44}-2V_{34}\) when columns 3 and 4 in one-based indexing are log(k3) and log(k4). The rank-deficient case returns no inverse covariance. For likelihood fitting, profile the rates and ratios and verify local approximations under multi-start and synthetic recovery. A visually good TAC fit can leave individual parameters weakly identified.
- Propagate a joint covariance in transformed space with seeded Gaussian draws and 2.5/50/97.5 percentiles. Carry common arterial uncertainties through both target and reference per draw. Use the same mechanism for mixture weights or reference nuisance parameters once their joint uncertainty is available. Report these as conditional intervals. Profile or bootstrap for near-boundary, strongly non-Gaussian or ill-conditioned fits. Barret reported typical local standard errors around 25% for poorly identified rate estimates and about 10% for the ratio, with larger exceptions. Those summaries are specific to that acquisition and fitting procedure and do not specify a joint prior. [Barret et al.](https://doi.org/10.2967/jnumed.116.182881)

### Spatial and disease-time separation

A versioned parcellation can use an aligned symmetric nonnegative matrix \(W\in\mathbb R^{R\times R}\) with zero diagonal, dimensionless after declared normalization. With slow time \(s\) in years and latent burden \(x(s)\in\mathbb R^R_{\ge0}\), the implemented research extension uses \(x(s)=\exp(-\rho s L)x(0)\), where \(L=\operatorname{diag}(W\mathbf1)-W\), \(\mathbf1\) is the all-ones vector and \(\rho\) is a nonnegative diffusion rate per year. This conservative baseline redistributes modeled burden along edges. At a visit, hold \(x\) fixed over the scan and set \(k_{3r}^{\rm visit}=k_{3r}^{\rm base}+k_{4r}g_rx_r\), with \(g_r\ge0\) in inverse burden units. This mapping is an explicit illustrative hypothesis with observable calibration requirements. It does not identify molecular transport. The visible stage layer alongside the simulator remains an ordinal anatomy demonstration and uses a separate state clock. Reference may be an independent run outside the graph.

Production should begin with persistence, linear mixed-effects and diffusion baselines, testing held-out data before adding regional production or clearance. A delayed disease extension would require signed flux conventions, explicit nonnegative history \(x(s\le0)\) on the longest delay interval, labeled edges and all delays in years. Use method of steps with a dense history interpolant and a maximum segment no larger than the shortest positive delay. Use adaptive step refinement at history discontinuities and compare with the zero-delay implementation. Asynchronous edge delays can break naive source/destination conservation, so a conservative delayed model must account for material in transit. No such delays enter the enabled graph extension. [Longitudinal structural-connectome prediction study](https://pubmed.ncbi.nlm.nih.gov/33957234/) · [Network diffusion study](https://pmc.ncbi.nlm.nih.gov/articles/PMC7785976/)

## 3. Assumptions and confounders

| Assumption | Exact output dependency | UI or API | Test or mitigation |
|---|---|---|---|
| Feng shape and parent anchor | P and f change delivery \(K_1 C_P\). The total plasma proxy changes vascular activity independently of the parent anchor. A global scaling of both arterial curves scales the entire TAC and cancels in SUVR when shared. Shape and timing changes generally survive division. | Parent anchor control, vascular convention, manifest metadata | Sweep parent anchors 0.103, 0.173, 0.243, floors below the smallest anchor and terminal slopes 0.003, 0.005, 0.008 min⁻¹. Refit with measured arterial input and compare joint effects across windows. Treat this grid as a stress test. |
| Non-equilibrium | Different slow eigenmodes in target/reference and a changing plasma tail make \(A_r/A_q\) window dependent. Model DVR at fixed rates is window independent. | Three windows, percent shifts and moving window to 209 min | Compare directly with matched subject ROI integrals across windows. Include the 190–210 min interval when data support it. Compare slope and signed residuals by group and region. |
| Flow and extraction | If K1 and k2 multiply by the same positive factor, VND and DVR are unchanged while time constants and SUVR may move. Independent rate changes can also change DVR. | Flow scenario control and editable rates | Perturb jointly and independently by ±10%, ±25%. Repeat with a variable reference. Use measured covariation when interpreting perfusion. |
| k3/k4 identifiability | Scaling k3 and k4 together fixes their ratio and VT but changes approach rates. Correlated local errors can reduce ratio variance. | Show target ratio separately. Python diagnostics expose SVD and covariance. | Compare full dynamic versus late-only frames, profiles versus inverse information, and synthetic recovery under distinct noise and arterial settings. |
| Putamen and choroid plexus | Faster fitted k4 can change TAC clearance. Changes in mixed-source activity shift any adjacent ROI estimate via a resolution matrix. Equal fitted ratios do not imply equal binding substrates. | Evidence registry linked in menu and simulator | Keep putamen and plexus signal distinct from cortical tau targets. Compare TAC shapes, GTM/no PVC, eroded masks and region-specific tracers or pathology when available. Flortaucipir inference cannot be borrowed from THK5351 blockade. |
| Partial volume and atrophy | Let \(M_{ij}\) be the fraction of true source \(j\) recovered in measured ROI \(i\), with rows summing to at most one when excluded activity is treated as zero. Then \(Y^{\rm obs}_i(t)=\sum_j M_{ij}Y_j(t)\). Changing M can change measured SUVR with constant underlying kinetics. | Registry labels PVC status. Export declares no PVC. Forward mixing is available in Python. | Validate M with an MRI-segmentation and resolution phantom, keep high-uptake adjacent sources explicit and report paired sensitivity. A matrix inversion can amplify noise. |
| Tracer / pipeline variance | ROI, reference, PVC, timing and tracer define the SUVR estimand. A published calibration \(z=\alpha\mathrm{SUVR}+\gamma\) applies to the matched pipeline and tracer with conversion uncertainty. | Registry preserves published coefficient rows and applicability; run export declares no harmonization | Match acquisition, masks and preprocessing or validate a paired bridge. Use out-of-sample slope and bias/limits of agreement; leave calibration independent of model fitting. |

[Flortaucipir kinetic modeling](https://doi.org/10.2967/jnumed.116.182881) · [Choroid plexus and PVC study](https://pmc.ncbi.nlm.nih.gov/articles/PMC6093830/) · [CenTauR external validation and Table 1](https://doi.org/10.1002/alz.71886)

## 4. Validation gates

**Numerical gates implemented in the suite.** Compare constant-input 2TCM against independent matrix exponential solutions for both states, observation and an off-grid window. Check delayed 1TCM analytic reduction, normal run balance within 2e−9 concentration units, and exact unity for identical target/reference curves. Compare Radau and DOP853 with absolute and relative tolerance 1e−7 on the fixture. Require browser/Python absolute SUVR discrepancy below 2e−5 across the preset/proxy matrix. Check flow scenario preserves DVR to 1e−12 and changes SUVR at least 0.001 in the fixture. Compare log-Jacobian with a halved step and detect rank deficiency using fewer frames than rates. Verify malformed exports, zero denominators, graph conservation, spillover identity and delayed onset.

**Study comparison.** AD lateral temporal defaults give 1.6957, 1.9495 and 2.2735 with the total-plasma vascular proxy, corresponding to +15.0% and +34.1% against the standard window. The legacy proxy gives 1.7107, 1.9768 and 2.3257 (+15.6%, +36.0%). Model DVR is 1.6184 in both. Barret’s approximate +20% and +30% describe reported upper cortical shifts in the study, and are not a matched lateral-temporal group average. This comparison verifies direction but cannot establish replication or a model error bound. The presets combine published means algebraically and a synthetic input. Validation requires independent participants' paired dynamic frames, parent-corrected arterial plasma, total whole blood and matched ROIs. [Barret et al.](https://doi.org/10.2967/jnumed.116.182881)

**Prespecified external kinetic validation proposal.** Fit on 0–50 and 80–130 min frames and lock parameters before testing 160–210 min where arterial samples permit. Include 1TCM + vb, 2TCM + vb and appropriate reference Logan/SRTM comparators for their matched estimands, plus early-window SUVR persistence for late-window SUVR. Split by participant and hold out a site externally. Nest any tuning, frame weighting and harmonization in training. Report frame-duration-weighted TAC errors, window SUVR error, signed percent shift error, bias and limits of agreement, stratified by cohort, region, ROI size and PVC. Provisional acceptance gates for planning are absolute mean shift bias ≤5 percentage points in both late windows and upper 95% paired subject bootstrap CI for SUVR MAE difference versus persistence below zero. Freeze gates based on repeatability and the study’s minimal relevant difference before viewing evaluation results. A proposed interval-coverage gate is 90–98% for nominal 95% intervals, with cluster bootstrap uncertainty. Failed gates limit claims to simulation.

**Spatial validation proposal.** Compare persistence, hierarchical regional slopes, graph diffusion, and the same diffusion model on degree-preserving rewired graphs. Lock parcellation, time origin, mapping gains, seeds, allowed sites, masks and outcome before evaluation. Require at least 5% relative MAE improvement versus the best prespecified nongraph baseline and a 95% paired participant-bootstrap CI for the MAE difference below zero at the independent site. Check longer intervals, different connectivity estimates, motion, atrophy, reference and PVC sensitivity. A failure to beat rewired graphs undermines anatomical specificity. This package contains no held-out participant evidence. [Flortaucipir repeatability study](https://pmc.ncbi.nlm.nih.gov/articles/PMC7705644/)

## 5. Canonical JSON export

The strict [Draft 2020-12](https://json-schema.org/draft/2020-12) schema is at `models/blackbox/kinetic-run.schema.json`. It defines reusable `BrainAtlasEntry` and a full **synthetic browser run** record. It records unrounded results, target/reference rates, exact input settings, solver and units, analysis assumptions, three windows, selected window, measured/synthetic/output claim status, and source links. The Python validator checks finite values, unknown fields, parameter relations, provenance references, ordered windows, solver range and consistency of analytic outputs. Its replay check can independently recompute exported SUVR. A validated example is included as example-run.json. Research solver arrays and measured data are separate contracts. A measured record would need a new schema version with the arterial sample series or immutable dataset references, processing metadata and uncertainty.

## 6. Running and embedding

From the extracted repository root, use a static server or the normal site build.

~~~sh
sh publish.sh
python preview.py --port 8000
~~~

Open `http://127.0.0.1:8000/models/blackbox.html`. For a static preview without the guide relay, run `python -m http.server --bind 127.0.0.1 8000` from the source root instead. Use **Tau-PET** in the header for the simulator or **Options → Tau-PET → Off-target evidence registry** when using the atlas. Open the same registry via the simulator. The embedded registry retains the supplied study data and standalone interface. Dataset values and registry study proposals are informational and never overwrite the simulator controls. Existing WebGL, atlas controls and guide remain in the Black Box page.

~~~sh
python -m pip install -r _build/blackbox/requirements.txt
node _build/blackbox/test-browser.mjs blackbox-test-fixtures.json
python _build/blackbox/test_kinetics.py blackbox-test-fixtures.json
python _build/blackbox/validate_record.py --replay black-box-kinetic-run.json
~~~

The published-assets browser smoke test is `node _build/blackbox/test-ui.cjs` after building the site and installing Playwright locally. `BB_EDGE` optionally selects an installed Chromium-based browser executable.

For a future standalone container, keep `models/blackbox.html` as the shell and `models/blackbox/` for its same-origin tool assets, including the registry and schemas. Serve the normal published directory as the static root initially. This retains the shell’s existing links, assets, synthetic twin data and classic variant. The outer container can own tool navigation and mounting. Keep scan minutes, ordinal stage and disease years independently typed. Preserve original relative paths if publishing under a prefix. If the shell itself needs embedding across origins, review existing SAMEORIGIN frame headers with the chosen host and embedding origin. Keep the registry frame same-origin. Vendor specifically licensed, pinned atlas/viewer assets if offline 3D is required. The Python reference runtime and tests stay outside the public directory. [HTML dialog specification](https://html.spec.whatwg.org/multipage/interactive-elements.html#the-dialog-element) · [Pydantic strict validation](https://docs.pydantic.dev/latest/concepts/strict_mode/)

The standard Cloudflare extensionless routes and public response headers apply to the published assets. [Cloudflare Pages serving behavior](https://developers.cloudflare.com/pages/configuration/serving-pages/) · [Cloudflare Pages response header configuration](https://developers.cloudflare.com/pages/configuration/headers/) · [NiiVue documentation](https://niivue.com/docs/)
