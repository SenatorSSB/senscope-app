import type { SmashBoxParameterSetDocument } from "./smashBoxParameterSetDocument";
import {
  serializeSmashBoxParameterSetDocument,
  smashBoxParameterSetSchemaVersion
} from "./smashBoxParameterSetDocument";

export const smashBoxExampleParameterSetDocument: SmashBoxParameterSetDocument = {
  schemaVersion: smashBoxParameterSetSchemaVersion,
  label: "Example Smash Box parameters",
  parameterSet: {
    normal: {
      xCenter: 128,
      yCenter: 128,
      left: 61,
      right: 195,
      up: 255,
      down: 0,
      xModifiers: {
        x1: 20,
        x2: 40,
        x3: 60
      },
      yModifiers: {
        y1Up: 20,
        y1Down: 20,
        y2Up: 40,
        y2Down: 40,
        y3Up: 60,
        y3Down: 60
      },
      tiltModifiers: {
        tilt1: {
          x: 197,
          yUp: 40,
          yDown: 40
        },
        tilt2: {
          x: 64,
          yUp: 32,
          yDown: 32
        },
        tilt3: {
          x: 80,
          yUp: 70,
          yDown: 70
        }
      }
    },
    mode: {
      xCenter: 128,
      yCenter: 200,
      left: 70,
      right: 186,
      up: 240,
      down: 16,
      xModifiers: {
        x1: 15,
        x2: 30,
        x3: 45
      },
      yModifiers: {
        y1Up: 10,
        y1Down: 10,
        y2Up: 25,
        y2Down: 25,
        y3Up: 40,
        y3Down: 40
      },
      tiltModifiers: {
        tilt1: {
          x: 197,
          yUp: 35,
          yDown: 35
        },
        tilt2: {
          x: 64,
          yUp: 28,
          yDown: 28
        },
        tilt3: {
          x: 80,
          yUp: 60,
          yDown: 60
        }
      }
    }
  }
};

export const smashBoxExampleParameterSetJson =
  serializeSmashBoxParameterSetDocument(smashBoxExampleParameterSetDocument);
