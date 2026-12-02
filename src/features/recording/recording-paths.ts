/** Story recordings live in Documents/recordings/<take id> while they are being recorded. */
export const RECORDINGS_FOLDER = 'recordings';

/** The segment folder, relative to Documents (RNAudioAPI's `subDirectory`). */
export const segmentSubdirectory = (id: string) => `${RECORDINGS_FOLDER}/${id}`;
