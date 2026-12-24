import cv2,numpy as np,sys
a=[cv2.imread(f'prove/ani_schivate_{n}.png') for n in sys.argv[2:]]
w=max(i.shape[1] for i in a); cv2.imwrite(f'prove/ani_schivate_{sys.argv[1]}.png',np.vstack([np.pad(i,((0,4),(0,w-i.shape[1]),(0,0)),constant_values=200) for i in a]))
