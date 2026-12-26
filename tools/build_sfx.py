# Kenney CC0 音效 OGG -> MP3：blender --background --factory-startup --python build_sfx.py -- <sci資料夾> <ui資料夾> <輸出>
import aud, sys, os
SCI, UI, OUT = sys.argv[sys.argv.index("--")+1:][:3]
J = {"arc":(SCI,"laserLarge_002"),"eshot":(SCI,"laserSmall_002"),"boom":(SCI,"explosionCrunch_002"),"boom2":(SCI,"explosionCrunch_000"),
 "bigboom":(SCI,"lowFrequency_explosion_001"),"hit1":(SCI,"impactMetal_000"),"hit2":(SCI,"impactMetal_002"),"hit3":(SCI,"impactMetal_004"),
 "zap":(SCI,"forceField_001"),"tide":(SCI,"spaceEngineLow_002"),"thrust":(SCI,"thrusterFire_002"),"door":(SCI,"doorOpen_001"),
 "click":(UI,"click_003"),"ok":(UI,"confirmation_002"),"pick":(UI,"select_006"),"err":(UI,"error_004"),"sw":(UI,"switch_002"),"mag":(UI,"switch_005")}
for k,(d,f) in J.items():
    p=os.path.join(OUT,k+".mp3")
    aud.Sound(os.path.join(d,f+".ogg")).rechannel(1).write(p,44100,1,aud.FORMAT_S16,aud.CONTAINER_MP3,aud.CODEC_MP3,96000)
    print("SFX",k,os.path.getsize(p))
