"""Lossless APNG from the game's actual 60 Hz scene samples, without tweening or palette conversion."""
import sys
from pathlib import Path
from PIL import Image

folder=Path(sys.argv[1] if len(sys.argv)>1 else 'screenshots/han-soyul')
out=Path(__file__).resolve().parents[1]/'assets/characters/han_soyul/previews'
files=sorted(folder.glob('motion-??.png'))
assert len(files)==64, 'Run scripts/han-soyul-shots.mjs first'
frames=[]
for file in files:
    with Image.open(file) as im:
        frames.append(im.convert('RGB').resize((im.width*2,im.height*2), Image.Resampling.NEAREST))
frames[0].save(out/'motion.png',save_all=True,append_images=frames[1:],duration=50,loop=0)
frames[12].save(out/'poses.png')
with Image.open(out/'motion.png') as movie:
    assert movie.is_animated and movie.n_frames==len(frames)
    for i,frame in enumerate(frames):
        movie.seek(i)
        assert movie.convert('RGB').tobytes()==frame.tobytes()
    print(movie.n_frames, 'lossless animation frames checked')
