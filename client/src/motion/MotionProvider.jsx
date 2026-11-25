import { LazyMotion, MotionConfig, domAnimation } from 'motion/react'

/* Wrap the app once. LazyMotion + `m` components keep Motion's first-load cost
   small (~5 kB instead of ~35 kB); `strict` throws if someone imports the full
   `motion` component by mistake. reducedMotion="user" follows the OS setting:
   transform animations are skipped and only opacity changes remain. */
export const MotionProvider = ({ children }) => (
  <LazyMotion features={domAnimation} strict>
    <MotionConfig reducedMotion="user">{children}</MotionConfig>
  </LazyMotion>
)
