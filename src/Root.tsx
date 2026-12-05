import React from "react";
import { Composition } from "remotion";
import { BridgeShort, BRIDGE_FRAMES } from "./videos/bridge/Bridge";
import { CastSheet, SHEET_W, SHEET_H } from "./videos/castsheet/CastSheet";
import { MoveDemo, MOVE_W, MOVE_H, MOVE_FRAMES } from "./videos/castsheet/MoveDemo";
import { TurnDemo, TURN_W, TURN_H, TURN_FRAMES } from "./videos/castsheet/TurnDemo";
import { LifeDemo, LIFE_W, LIFE_H, LIFE_FRAMES } from "./videos/castsheet/LifeDemo";
import { GestureDemo, GEST_W, GEST_H, GEST_FRAMES } from "./videos/castsheet/GestureDemo";
import { OrderDemo, ORDER_W, ORDER_H, ORDER_FRAMES } from "./videos/castsheet/OrderDemo";

export const Root: React.FC = () => (
  <>
    <Composition id="BridgeShort" component={BridgeShort} durationInFrames={BRIDGE_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="CastSheet" component={CastSheet} durationInFrames={1} fps={30} width={SHEET_W} height={SHEET_H} />
    <Composition id="MoveDemo" component={MoveDemo} durationInFrames={MOVE_FRAMES} fps={30} width={MOVE_W} height={MOVE_H} />
    <Composition id="TurnDemo" component={TurnDemo} durationInFrames={TURN_FRAMES} fps={30} width={TURN_W} height={TURN_H} />
    <Composition id="LifeDemo" component={LifeDemo} durationInFrames={LIFE_FRAMES} fps={30} width={LIFE_W} height={LIFE_H} />
    <Composition id="GestureDemo" component={GestureDemo} durationInFrames={GEST_FRAMES} fps={30} width={GEST_W} height={GEST_H} />
    <Composition id="OrderDemo" component={OrderDemo} durationInFrames={ORDER_FRAMES} fps={30} width={ORDER_W} height={ORDER_H} />
  </>
);
