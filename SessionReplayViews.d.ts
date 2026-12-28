import { View } from "react-native";

/**
 * A View whose texts, and those of the views inside it, are placeholders in Session Replay recordings.
 * It does nothing when the app does not include Session Replay.
 * A Modal opens in a window of its own, so a mask around it does not reach its content: put the mask inside the Modal.
 */
export const SessionReplayMask: typeof View;

/**
 * A View that is one empty box in Session Replay recordings, with none of the views inside it recorded.
 * It does nothing when the app does not include Session Replay.
 * A Modal opens in a window of its own, so a block around it does not reach its content: put the block inside the Modal.
 */
export const SessionReplayBlock: typeof View;
