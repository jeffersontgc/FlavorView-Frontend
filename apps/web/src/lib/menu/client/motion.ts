import { REDUCED_MOTION_QUERY } from '../constants';

// The diner asked the system for less motion: jumps instead of smooth scrolls, no slides, no auto-rotation
export const prefersReducedMotion = (): boolean => window.matchMedia(REDUCED_MOTION_QUERY).matches;
