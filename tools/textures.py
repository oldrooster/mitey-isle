"""Generates the hand-painted tile set (needs access to the Gemini image API), then makes
every tile seamless and normalises it around mid-grey so shaders can tint it.
Usage: python3 textures.py <raw-dir>   (raw images are cached there)"""
import base64, json, os, sys, urllib.request, io
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageFilter
RAW = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'tex')
os.makedirs(OUT, exist_ok=True)
STYLE = ("Seamless tileable square game texture, hand-painted storybook style with soft brush strokes, "
 "perfectly flat top-down orthographic view, even diffuse lighting, no shadows cast from outside, no border, "
 "no text, no perspective, uniform density edge to edge. Subject: ")
T = [
 ('sand', 'golden beach sand with gentle wind ripples and a few tiny shell specks'),
 ('grass', 'short lush green meadow grass, small painted blades and soft clumps'),
 ('jungle', 'jungle floor covered with overlapping dark green leaves, moss and small ferns'),
 ('redrock', 'red-orange canyon cliff face with clear horizontal sedimentary strata bands and cracks, front view'),
 ('rock', 'grey mountain cliff rock with chunky angular facets and cracks, front view'),
 ('snow', 'soft white snow with subtle pale blue drifts'),
 ('mud', 'wet mossy swamp mud with patches of moss and tiny puddles'),
 ('dirt', 'trodden light brown dirt trail with scattered small embedded pebbles'),
 ('planks', 'weathered wooden planks running horizontally, four planks tall, with grain and nails, front view'),
 ('stone', 'castle wall of cut stone blocks in regular rows, six rows, mortar lines, slight moss, front view'),
 ('bark', 'tree bark with vertical ridges and grooves, front view'),
 ('leaves', 'many overlapping small oval green leaves of a leafy bush, random organic arrangement facing all directions, no stems or rows'),
 ('roof', 'overlapping rounded clay roof shingles in rows, front view'),
 ('cloth', 'plain cream woven sail canvas cloth with subtle weave and soft folds'),
 ('thatch', 'dry straw thatch with vertical strands in layered rows, front view'),
 ('sandstone', 'ancient temple wall of large carved sandstone blocks with worn simple geometric glyph carvings, front view'),
 ('cobble', 'rounded cobblestone paving with grass in gaps, top view'),
 ('paint', 'plain off-white plaster with very subtle painterly brush strokes'),
]
def gen(t):
    name, subj = t; p = f'{RAW}/{name}.png'
    if os.path.exists(p): return
    body = json.dumps({"contents":[{"parts":[{"text":STYLE+subj}]}],"generationConfig":{"responseModalities":["IMAGE"]}}).encode()
    for _ in range(3):
        try:
            r = urllib.request.Request('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent',
                body, {'Content-Type':'application/json','x-goog-api-key':os.environ.get('GEMINI_API_KEY','dummy')})
            d = json.load(urllib.request.urlopen(r, timeout=120))
            for part in d['candidates'][0]['content']['parts']:
                if 'inlineData' in part:
                    Image.open(io.BytesIO(base64.b64decode(part['inlineData']['data']))).convert('RGB').save(p); return
        except Exception as e: err = e
    print('FAILED', name, err)
def seamless(a):
    # cross-fade borders with the opposite side; strata/planks keep their rows
    n = a.shape[0]; m = n//8
    for ax in (0,1):
        a = np.moveaxis(a, ax, 0); core = a[:n-m].copy()
        w = np.linspace(0,1,m); w = (w*w*(3-2*w)).reshape(-1,1,1)
        core[:m] = a[:m]*w + a[n-m:]*(1-w)
        a = np.moveaxis(core, 0, ax)
        a = np.asarray(Image.fromarray(np.clip(a,0,255).astype('uint8')).resize((n,n), Image.LANCZOS)).astype('float32')
    return a
def proc(t):
    name = t[0]; im = Image.open(f'{RAW}/{name}.png')
    s = min(im.size); c = int(s*.03)
    im = im.crop((c,c,s-c,s-c)).resize((768,768), Image.LANCZOS)
    a = seamless(np.asarray(im).astype('float32'))
    img = Image.fromarray(np.clip(a,0,255).astype('uint8')).resize((512,512), Image.LANCZOS)
    a = np.asarray(img).astype('float32')
    low = np.stack([np.asarray(Image.fromarray(np.tile(a[...,k],(3,3)).astype('uint8')).filter(ImageFilter.GaussianBlur(90)))[512:1024,512:1024] for k in range(3)],-1).astype('float32')
    a = a/np.maximum(low,8)*127            # flatten large-scale variation, centre at 127
    l = a.mean(-1,keepdims=True); a = l+(a-l)*(.2 if name in ('snow','paint','cloth') else .55)
    sd = a.mean(-1).std(); a = 127+(a-a.mean((0,1)))*float(np.clip(sd, *((5,8) if name in ('snow','paint','cloth') else (17,30)))/sd)   # even out contrast
    Image.fromarray(np.clip(a,0,255).astype('uint8')).save(f'{OUT}/{name}.jpg', quality=84)
with ThreadPoolExecutor(6) as ex: list(ex.map(gen, T))
for t in T: proc(t)
W = Image.new('RGB',(6*256,3*256))
for i,t in enumerate(T):
    im = Image.open(f'{OUT}/{t[0]}.jpg'); q=Image.new('RGB',(1024,1024)); [q.paste(im,(x*512,y*512)) for x in(0,1) for y in(0,1)]
    W.paste(q.resize((256,256)),(i%6*256,i//6*256))
W.save(f'{RAW}/_sheet.png')
