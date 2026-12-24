import cv2,sys,numpy as np
B='../cav/prove/'
im=[cv2.imread(B+f'gambe_pose{i}.png') for i in range(8)]
cv2.imwrite(B+'gambe_poseA.png',np.vstack([np.hstack(im[0:2]),np.hstack(im[2:4])])); cv2.imwrite(B+'gambe_poseB.png',np.vstack([np.hstack(im[4:6]),np.hstack(im[6:8])]))
