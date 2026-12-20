import React from "react";
import { Composition } from "remotion";
import { BridgeShort, BRIDGE_FRAMES } from "./videos/bridge/Bridge";
import { CastSheet, SHEET_W, SHEET_H } from "./videos/castsheet/CastSheet";
import { MoveDemo, MOVE_W, MOVE_H, MOVE_FRAMES } from "./videos/castsheet/MoveDemo";
import { TurnDemo, TURN_W, TURN_H, TURN_FRAMES } from "./videos/castsheet/TurnDemo";
import { LifeDemo, LIFE_W, LIFE_H, LIFE_FRAMES } from "./videos/castsheet/LifeDemo";
import { GestureDemo, GEST_W, GEST_H, GEST_FRAMES } from "./videos/castsheet/GestureDemo";
import { OrderDemo, ORDER_W, ORDER_H, ORDER_FRAMES } from "./videos/castsheet/OrderDemo";
import { EmuPreview, EMU_FRAMES } from "./videos/preview/EmuPreview";
import { EurekaPreview, EUREKA_FRAMES } from "./videos/preview/EurekaPreview";
import { MotionDemo, MOTION_FRAMES } from "./videos/preview/MotionDemo";
import { MotionDemo3D, MOTION3D_FRAMES } from "./videos/preview/MotionDemo3D";
import { KitDemo3D, KIT3D_FRAMES } from "./videos/preview/KitDemo3D";
import { PeopleSheet, PEOPLE_W, PEOPLE_H, PEOPLE_FRAMES } from "./videos/castsheet/PeopleSheet";
import { PlantStory, PLANT_FRAMES } from "./videos/stories/PlantStory";
import { CastReel, REEL_FRAMES } from "./videos/castsheet/CastReel";
import { MotionLab, LAB_FRAMES, LAB_W, LAB_H } from "./videos/castsheet/MotionLab";
import { JapanStory, JAPAN_FRAMES } from "./videos/stories/JapanStory";
import { CamLab, CAMLAB_FRAMES } from "./videos/stories/CamLab";
import { MolassesStory, MOLASSES_FRAMES } from "./videos/stories/MolassesStory";
import { Rick3DDemo, RICK3D_FRAMES } from "./videos/castsheet/Rick3DDemo";
import { Rick2DDemo, RICK2D_FRAMES } from "./videos/castsheet/Rick2DDemo";
import { RickScene, RICKSCENE_FRAMES } from "./videos/castsheet/RickScene";
import { RickStore, RICKSTORE_FRAMES } from "./videos/castsheet/RickStore";
import { RickCastTest, RICKCASTTEST_FRAMES } from "./videos/castsheet/RickCastTest";
import { UmbrellaSetTest, UMBRELLASETTEST_FRAMES } from "./videos/castsheet/UmbrellaSetTest";
import { TownTest, TOWNTEST_FRAMES } from "./videos/castsheet/TownTest";
import { StickyStory, STICKY_FRAMES } from "./videos/stories/StickyStory";

export const Root: React.FC = () => (
  <>
    <Composition id="BridgeShort" component={BridgeShort} durationInFrames={BRIDGE_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="CastSheet" component={CastSheet} durationInFrames={1} fps={30} width={SHEET_W} height={SHEET_H} />
    <Composition id="MoveDemo" component={MoveDemo} durationInFrames={MOVE_FRAMES} fps={30} width={MOVE_W} height={MOVE_H} />
    <Composition id="TurnDemo" component={TurnDemo} durationInFrames={TURN_FRAMES} fps={30} width={TURN_W} height={TURN_H} />
    <Composition id="LifeDemo" component={LifeDemo} durationInFrames={LIFE_FRAMES} fps={30} width={LIFE_W} height={LIFE_H} />
    <Composition id="GestureDemo" component={GestureDemo} durationInFrames={GEST_FRAMES} fps={30} width={GEST_W} height={GEST_H} />
    <Composition id="OrderDemo" component={OrderDemo} durationInFrames={ORDER_FRAMES} fps={30} width={ORDER_W} height={ORDER_H} />
    <Composition id="EmuPreview" component={EmuPreview} durationInFrames={EMU_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="EurekaPreview" component={EurekaPreview} durationInFrames={EUREKA_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="MotionDemo" component={MotionDemo} durationInFrames={MOTION_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="MotionDemo3D" component={MotionDemo3D} durationInFrames={MOTION3D_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="KitDemo3D" component={KitDemo3D} durationInFrames={KIT3D_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="PeopleSheet" component={PeopleSheet} durationInFrames={PEOPLE_FRAMES} fps={30} width={PEOPLE_W} height={PEOPLE_H} />
    <Composition id="PlantStory" component={PlantStory} durationInFrames={PLANT_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="StickyStory" component={StickyStory} durationInFrames={STICKY_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="CastReel" component={CastReel} durationInFrames={REEL_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="MotionLab" component={MotionLab} durationInFrames={LAB_FRAMES} fps={30} width={LAB_W} height={LAB_H} />
    <Composition id="JapanStory" component={JapanStory} durationInFrames={JAPAN_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Rick3DDemo" component={Rick3DDemo} durationInFrames={RICK3D_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Rick2DDemo" component={Rick2DDemo} durationInFrames={RICK2D_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="RickScene" component={RickScene} durationInFrames={RICKSCENE_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="RickStore" component={RickStore} durationInFrames={RICKSTORE_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="RickCastTest" component={RickCastTest} durationInFrames={RICKCASTTEST_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="UmbrellaSetTest" component={UmbrellaSetTest} durationInFrames={UMBRELLASETTEST_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="TownTest" component={TownTest} durationInFrames={TOWNTEST_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="MolassesStory" component={MolassesStory} durationInFrames={MOLASSES_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="CamLab" component={CamLab} durationInFrames={CAMLAB_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
