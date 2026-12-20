import { z } from "zod";

/** A local date-time as a camera file name says it, with no zone: "YYYY-MM-DDTHH:MM:SS". */
const cameraTimeSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);

export const cameraKindSchema = z.enum(["video", "image"]);

export const cameraItemSchema = z.object({
  /** The file name, such as `cam_20261220065753.mp4`. */
  name: z.string().min(1),
  kind: cameraKindSchema,
  /** The time from the file name, in the camera's local time. */
  time: cameraTimeSchema,
  /** Null for every image and for a video whose length cannot be read. */
  lengthSeconds: z.number().positive().nullable(),
});

/** Body of the answer to the day's items. */
export const cameraDayBodySchema = z.discriminatedUnion("state", [
  z.object({ state: z.literal("off") }),
  z.object({ state: z.literal("ok"), items: z.array(cameraItemSchema) }),
]);

/** Body of the answer to the days with footage. */
export const cameraDaysBodySchema = z.discriminatedUnion("state", [
  z.object({ state: z.literal("off") }),
  z.object({ state: z.literal("ok"), days: z.array(z.iso.date()) }),
]);

/** Path parts of the day's items: a real date. */
export const cameraDayQuerySchema = z
  .object({
    year: z.string().regex(/^\d{4}$/),
    month: z.string().regex(/^(0[1-9]|1[0-2])$/),
    day: z.string().regex(/^(0[1-9]|[12]\d|3[01])$/),
  })
  .refine(({ year, month, day }) => z.iso.date().safeParse(`${year}-${month}-${day}`).success, {
    message: "must be a real date",
    path: ["day"],
  });

export type CameraKind = z.infer<typeof cameraKindSchema>;
export type CameraItem = z.infer<typeof cameraItemSchema>;
export type CameraDayBody = z.infer<typeof cameraDayBodySchema>;
export type CameraDaysBody = z.infer<typeof cameraDaysBodySchema>;
export type CameraDayQuery = z.infer<typeof cameraDayQuerySchema>;
