# 換槍櫃（提案用）：正面朝 -Y，寬 2.6 公尺。-- <輸出資料夾>
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
OUT = sys.argv[sys.argv.index('--') + 1]; fresh(); k = Kit(.9, 31); b = 'body'
k.box(b, (0, .10, .09), (2.60, .62, .18), 'gun', b=.02); k.box(b, (0, .22, 1.22), (2.44, .12, 2.10), 'teal', b=.02); k.box(b, (0, .155, 1.24), (2.20, .03, 1.86), 'bone', b=.008)
for s in (-1, 1):
    k.box(b, (s * 1.22, .10, 1.24), (.12, .40, 2.16), 'bone', b=.02); k.bolts(b, [(s * 1.22, -.105, z) for z in (.30, .80, 1.30, 1.80, 2.20)], .022, rot=(H, 0, 0), h=.014); k.box(b, (s * 1.22, -.104, .52), (.05, .012, .22), 'ochre', b=.004)
k.box(b, (0, .06, 2.40), (2.60, .50, .20), 'verm', b=.03); k.box(b, (0, -.198, 2.40), (1.30, .02, .13), 'black', b=.006)
k.text(b, 'ARMORY', .11, 'g_warm', T((0, -.211, 2.40), (H, 0, 0)))
for i in range(3): z = 1.98 - i * .62; k.box(b, (0, .10, z - .34), (2.20, .13, .022), 'steel', b=.004); k.box(b, (0, .045, z + .245), (2.12, .03, .018), 'g_warm', b=.003)
for i in range(3):
    for j in range(2):
        x, z = (j - .5) * 1.10, 1.98 - i * .62
        for d in (-.24, .20): k.rod(b, (x + d, .14, z - .075), (x + d, -.02, z - .055), .012, 'brass', n=8)
k.tube(b, [(1.10, .20, 2.48), (1.10, .20, 2.72), (.80, .20, 2.78)], .028, 'rubber', 10, bend=.08); k.box(b, (.98, -.14, .27), (.34, .16, .18), 'ochre', b=.02); k.box(b, (.98, -.222, .29), (.20, .008, .07), 'g_mint', b=.003)
o = k.build(); ao_vertex(list(o.values()), True, .5, 1.1, 40); export(f'{OUT}/e_rack.glb')
