// Quy tắc khung: docs/design.md mục "Quy tắc khung".
import { z } from "zod";

export const FPS = 30;
export const SAMPLE_RATE = 48000;
export const SAMPLES_PER_FRAME = SAMPLE_RATE / FPS;

export const FrameSchema = z.int().min(0);
export const FrameCountSchema = z.int().min(1);
