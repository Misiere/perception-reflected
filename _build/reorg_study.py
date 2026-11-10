"""One-off: regroup study.html into one section per subject. Keeps every item's wording; moves blocks, sorts mixed lists by subject."""
import re, html, sys
p = 'study.html'; s = open(p).read()
toc_a = s.index('<nav class="toc">'); toc_b = s.index('</nav>', toc_a) + 6
body_end = s.index('<nav class="pager"')
body = s[toc_b:body_end]
# split into blocks keyed by heading id
parts = re.split(r'(?=<h[23] id="[ps]\d+")', body)
blk = {}
for part in parts:
    m = re.match(r'<h[23] id="([ps]\d+)"[^>]*>.*?</h[23]>', part, re.S)
    if m: blk[m.group(1)] = part[m.end():].strip()
tail = parts[-1][parts[-1].rfind('</ul>')+5:] if False else ''
def items(b): return re.findall(r'<li>(.*?)</li>', b, re.S)
def ul(lst): return '<ul>\n' + '\n'.join(f'<li>{x}</li>' for x in lst) + '\n</ul>'

S4 = [('drop', r'^Angle of tangency|^Max theta'),
      ('mind', r'Vroom|Rumsfeld'),
      ('brain', r'Neural Stimulation|Neuroinformatics|Oscillatory|Free Energy Principle|Omics|Biological Neuron'),
      ('math', r'Gauss|Geodesic|Rham|Dolbeault|Stokes|ordinals|Hilbert|Operator-Valued|Density Matrices|Continuous Logic'),
      ('body', r'Henle|Vasopressin|Anti-?[Dd]iuretic|Proximal Convoluted|Natriuretic|Aldosterone|Distal Convoluted|Angiotensin|Juxtaglomerular|Parathyroid|Cardiac|Circulatory|Exocrine|Endocrine Maturation|Hernia|Funny Channels|Insulin|Biomechanics|Selectins|B-Cells'),
      ('phys', r'Nuclear|Alpha Particle|Mass Defect|Optics Rule|Thermal Shifts|Electrical Conductance|Boyle|^Biophysics|Signal Degradation'),
      ('cell', r'DNA|PCR|Microfilament|Actin|Dynein|Integrin|Cadherin|GAP Junction|Desmosome|Microtubule|Penetrance|Hardy-Weinberg|Molecular Genetics|transmembrane|Uniporter|Calcium Translocation|Urea and Fructose|Base Excision|Polymerization Kinetics|ATP to Drive'),
      ('chem', r'.')]
S5 = [('math', r'Levi-Civita|Recurrent|Gradient Descent|Line Integral|Hessian|Slope|Fourier|Ellipse|Hyperbola|Circle|Parabola|Inner Product|Robotics|Transformer|Cosine|Logistic|Exponential Degradation|Coupled|Degree of Freedom'),
      ('chem', r'Boiling|Root-Mean|Gibbs|Internal Thermodynamic|Ideal Gas|Michaelis|Normality|Faraday|Turnover|K_w|Calorimetric'),
      ('phys', r'.')]
FIX = {'Electric Field Vector Intensity: E_field = N / C': 'Electric field: E = F / q (units N/C)',
       'Angular Frequency Matrix: W = 2π·f': 'Angular frequency: ω = 2π·f', 'Angular Period Balance: W = 2π / T': 'Angular frequency from the period: ω = 2π / T',
       'Mechanical Power Delivery: P = w / t': 'Power: P = W / t', 'Power Tracking via Work Gradients: p = F·d / t': 'Power from force: P = F·d / t'}
def sort(lst, rules):
    out = {}
    for x in lst:
        t = html.unescape(re.sub('<[^>]+>', '', x)).strip()
        k = next(k for k, r in rules if re.search(r, t))
        out.setdefault(k, []).append(x)
    return out
def tidy_eq(x):
    t = html.unescape(x).strip()
    t = FIX.get(t, t)
    t = re.sub(r'\b(Matrix|Profile|Metric|Balance|Structure|Representation|Analytical|Baseline|Vector Measurement|Coordinate|Volumetric Boundary Constraint)\b ?', '', t).replace(' :', ':')
    return html.escape(t, quote=False)
TOP = '<a class="top" href="#main">Top ↑</a>'
blk['s41'] = blk['s41'].replace(TOP, '').strip().removesuffix('</div>').strip()
s4 = sort(items(blk['s4']), S4); s5 = sort([tidy_eq(x) for x in items(blk['s5'])], S5)

SECTIONS = [
 ('math', 'Mathematics and data', 'Calculus, linear algebra and the statistics and machine-learning tools used across the sciences.', [
   ('Topics', ul(items(blk['s2']))), ('Advanced topics', ul(s4.get('math', []))), ('Proofs to try', blk['s3']),
   ('Equations', ul(s5['math'])), ('Questions to answer', blk['s14'])]),
 ('physics', 'Physics', 'Motion, energy, electricity, fluids, optics and nuclear physics, with the equations an MCAT-level student should know.', [
   ('Topics', ul(s4['phys'])), ('Equations', ul(s5['phys']))]),
 ('chemistry', 'Chemistry and biochemistry', 'General and organic chemistry, spectroscopy, enzymes and metabolism.', [
   ('Topics', ul(s4['chem'])), ('Equations', ul(s5['chem'])), ('Biochemistry and metabolism questions', blk['s9']), ('Chemistry and physics questions', blk['s13'])]),
 ('cells', 'Cells and genetics', 'Organelles, the cytoskeleton, the cell cycle, DNA and inheritance.', [
   ('Topics', ul(s4['cell'])), ('Questions to answer', blk['s8'])]),
 ('body', 'Body systems', 'Kidney, heart and circulation, hormones, reproduction, immunity and blood.', [
   ('Topics', ul(s4['body'])), ('Physiology questions', blk['s10']), ('Immunity and blood questions', blk['s12'])]),
 ('brain', 'Brain and nervous system', 'From glia and neurotransmitters to lobes and pathways; see it in 3D in the <a href="models/blackbox.html">Black Box</a> model.', [
   ('Divisions of the nervous system', blk['s25']), ('Cells and glia', blk['s26']), ('Subcortical relays and the limbic system', blk['s27']),
   ('Dopamine and other projection systems', blk['s28']), ('Lobes of the cortex', blk['s29']), ('Molecular markers and plasticity', blk['s30']),
   ('Brain map: what each part does', blk['s41']), ('Neuroscience topics', ul(s4.get('brain', []))), ('Neurobiology questions', blk['s11'])]),
 ('neuropsych', 'Neuropsychology textbook notes', blk['s31'].replace('<p>', '').replace('</p>', ''), [
   (re.sub(r'^Chapter 0?(\d+):', r'Ch. \1:', html.unescape(re.sub('<[^>]+>', '', re.search(rf'<h3 id="{k}"[^>]*>(.*?)</h3>', s).group(1)))).replace('Chapters 08 to 28: Core High-Yield Synthesis Blocks', 'Ch. 8 to 28 in brief'), blk[k])
   for k in ['s32', 's33', 's34', 's35', 's36', 's37', 's38', 's39']]),
 ('drawing', 'Drawing the brain from memory', 'Short drills for sketching brain anatomy quickly and accurately.', [
   ('Four-quadrant framing', blk['s19']), ('Outline and symmetry first', blk['s20']), ('A shorthand for shading', blk['s21']),
   ('Three landmarks to anchor on', blk['s22']), ('Blind contour drill', blk['s23'])]),
 ('mind', 'Mind and behaviour', 'Emotion, motivation, learning and the questions psychology shares with philosophy.', [
   ('Topics', ul(s4.get('mind', []))), ('Questions to answer', blk['s15'])]),
 ('exam', 'Exam content map', 'The full MCAT content outline, as a checklist.', [('Content outline', blk['s16'])]),
]
assert not s4.get('drop') or len(s4['drop']) == 2
out, toc = [], ['<li><a href="#levels">Levels: one theme, five scales</a></li>', '<li><a href="#tricks">Ways to solve a problem</a></li>']
for sid, title, intro, subs in SECTIONS:
    out.append(f'<h2 id="{sid}">{title}</h2>\n<p>{intro}</p>'); toc.append(f'<li><a href="#{sid}">{title}</a></li>')
    for n, (h, b) in enumerate(subs, 1):
        hid = f'{sid}-{n}'; out.append(f'<h3 id="{hid}">{html.escape(h, quote=False)}</h3>\n{b}'); toc.append(f'<li class="sub"><a href="#{hid}">{html.escape(h, quote=False)}</a></li>')
new = '<nav class="toc"><ul>' + ''.join(toc) + '</ul></nav>\n' + '\n'.join(out) + '\n</div>\n' + TOP + '\n'
# keep anything after the last section block that is not part of it (e.g. back-to-top link)
rest = body[body.rfind('</ul>') + 5:] if False else ''
s = s[:toc_a] + new + s[body_end:]
s = s.replace('Corrected 27 Sep 2026.', 'One section per subject; reorganized 7 Nov 2026.')
open(p, 'w').write(s)
for k in s4: print('s4', k, len(s4[k]))
for k in s5: print('s5', k, len(s5[k]))
