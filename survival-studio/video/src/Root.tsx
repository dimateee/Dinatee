import { Composition } from "remotion";
import { MyComposition } from "./Composition";
import { RigTest } from "./sheets/RigTest";
import { CharacterSheet } from "./sheets/CharacterSheet";
import { CycleTest } from "./sheets/CycleTest";
import { TestFrame } from "./sheets/TestFrames";
import { KaraokeTest } from "./sheets/KaraokeTest";
import { EPISODE_FRAMES, PropuskEpisode } from "./episodes/propusk/Episode";
import { Cover } from "./episodes/propusk/Cover";
import { RigTest2 } from "./series66/RigTest2";
import { CastSheet, Frame66, Test15 } from "./series66/Sheets66";
import { Cycles66 } from "./series66/Cycles66";
import { Ep66_1, Ep66_2 } from "./series66/Episodes66";
import { Tretiy, TRETIY_FRAMES } from "./episodes/tretiy/Tretiy";
import { TretiyCover } from "./episodes/tretiy/TretiyCover";
import { Bunker1, BUNKER1_FRAMES } from "./episodes/bunker/Bunker1";
import { BunkerCover } from "./episodes/bunker/BunkerCover";
import { Bunker2, BUNKER2_FRAMES } from "./episodes/bunker/Bunker2";
import { Bunker3, BUNKER3_FRAMES } from "./episodes/bunker/Bunker3";
import { Podval1, PODVAL1_FRAMES } from "./episodes/podval/Podval1";
import { PodvalCover, Podval3bCover } from "./episodes/podval/PodvalCover";
import { Podval2, PODVAL2_FRAMES } from "./episodes/podval/Podval2";
import { Podval3, PODVAL3_FRAMES } from "./episodes/podval/Podval3";
import { Podval2b, PODVAL2B_FRAMES } from "./episodes/podval/Podval2b";
import { Svet1, SVET1_FRAMES } from "./episodes/svet/Svet1";
import { Svet2, SVET2_FRAMES } from "./episodes/svet/Svet2";
import { Svet3, SVET3_FRAMES } from "./episodes/svet/Svet3";
import { Svet4, SVET4_FRAMES } from "./episodes/svet/Svet4";
import { Db1, DB1_FRAMES } from "./episodes/db/Db1";
import { Db2, DB2_FRAMES } from "./episodes/db/Db2";
import { HantaCover } from "./episodes/hanta/HantaCover";
import { Hanta1, HANTA1_FRAMES } from "./episodes/hanta/Hanta1";
import { Petr1, PETR1_FRAMES } from "./episodes/petr/Petr1";
import { PetrHeads, PetrKeys } from "./episodes/petr/Heads";
import { PetrCover } from "./episodes/petr/Cover";
import { Moroz1, MOROZ1_FRAMES } from "./episodes/moroz/Moroz1";
import { Db3, DB3_FRAMES } from "./episodes/db/Db3";
import { Podval3b, PODVAL3B_FRAMES } from "./episodes/podval/Podval3b";
import { Db4, DB4_FRAMES } from "./episodes/db/Db4";
import { Db2Cover, Db3Cover, Db4Cover } from "./episodes/db/DbCover";
import { Bee1, BEE1_FRAMES } from "./episodes/bee/Bee1";
import { Zom1, ZOM1_FRAMES } from "./episodes/zom/Zom1";
import { Zom1Cover } from "./episodes/zom/ZomCover";
import { AnimeTest } from "./episodes/zom/AnimeTest";
import { TurTest } from "./episodes/tur/TurTest";
import { Tur1, TUR1_FRAMES } from "./episodes/tur/Tur1";
import { Tur2, TUR2_FRAMES } from "./episodes/tur/Tur2";
import { Kira, KIRA_FRAMES, KiraStory, KIRA_STORY_FRAMES } from "./episodes/kira/Kira";
import { KiraQR, KIRAQR_FRAMES } from "./episodes/kira/KiraQR";
import { Elka, ELKA_FRAMES } from "./episodes/elka/Elka";
import { Zima, ZIMA_FRAMES } from "./episodes/zima/Zima";
import { DbCast } from "./episodes/db/DbCast";
import { Cam1, CAM1_FRAMES } from "./episodes/cam/Cam1";
import { EP1 } from "./series66/ep1";
import { EP2 } from "./series66/ep2";
import { epFrames } from "./series66/engine";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <MyComposition />
      <Composition id="RigTest" component={RigTest} durationInFrames={1} fps={30} width={1500} height={900} />
      <Composition id="CharacterSheet" component={CharacterSheet} durationInFrames={1} fps={30} width={2400} height={1500} />
      <Composition id="HeroWalk" component={CycleTest} defaultProps={{ kind: "heroWalk" as const }} durationInFrames={96} fps={30} width={1080} height={600} />
      <Composition id="HeroRun" component={CycleTest} defaultProps={{ kind: "heroRun" as const }} durationInFrames={64} fps={30} width={1080} height={600} />
      <Composition id="DogWalk" component={CycleTest} defaultProps={{ kind: "dogWalk" as const }} durationInFrames={96} fps={30} width={1080} height={600} />
      <Composition id="FrameRegime" component={TestFrame} defaultProps={{ variant: "regime" as const }} durationInFrames={1} fps={30} width={1080} height={1920} />
      <Composition id="FrameSryv" component={TestFrame} defaultProps={{ variant: "sryv" as const }} durationInFrames={1} fps={30} width={1080} height={1920} />
      <Composition id="KaraokeTest" component={KaraokeTest} durationInFrames={150} fps={30} width={1080} height={1920} />
      <Composition id="Propusk" component={PropuskEpisode} durationInFrames={EPISODE_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="PropuskCover" component={Cover} defaultProps={{ variant: "cover" as const }} durationInFrames={1} fps={30} width={1080} height={1920} />
      <Composition id="PropuskThumb" component={Cover} defaultProps={{ variant: "thumb" as const }} durationInFrames={1} fps={30} width={1280} height={720} />
      <Composition id="RigTest2" component={RigTest2} durationInFrames={1} fps={30} width={1600} height={900} />
      <Composition id="CastSheet" component={CastSheet} durationInFrames={1} fps={30} width={2400} height={2000} />
      <Composition id="Test15" component={Test15} durationInFrames={450} fps={30} width={1080} height={1920} />
      <Composition id="F66-yard" component={Frame66} defaultProps={{ v: "yard" as const }} durationInFrames={1} fps={30} width={1080} height={1920} />
      <Composition id="F66-interior" component={Frame66} defaultProps={{ v: "interior" as const }} durationInFrames={1} fps={30} width={1080} height={1920} />
      <Composition id="F66-night" component={Frame66} defaultProps={{ v: "night" as const }} durationInFrames={1} fps={30} width={1080} height={1920} />
      <Composition id="F66-fog" component={Frame66} defaultProps={{ v: "fog" as const }} durationInFrames={1} fps={30} width={1080} height={1920} />
      <Composition id="F66-winter" component={Frame66} defaultProps={{ v: "winter" as const }} durationInFrames={1} fps={30} width={1080} height={1920} />
      <Composition id="F66-howto" component={Frame66} defaultProps={{ v: "howto" as const }} durationInFrames={1} fps={30} width={1080} height={1920} />
      <Composition id="F66-ritm" component={Frame66} defaultProps={{ v: "ritm" as const }} durationInFrames={1} fps={30} width={1080} height={1920} />
      <Composition id="F66-notebook" component={Frame66} defaultProps={{ v: "notebook" as const }} durationInFrames={1} fps={30} width={1080} height={1920} />
      <Composition id="Walk66Man" component={Cycles66} defaultProps={{ who: "man" as const }} durationInFrames={72} fps={30} width={1080} height={720} />
      <Composition id="Walk66Dog" component={Cycles66} defaultProps={{ who: "dog" as const }} durationInFrames={72} fps={30} width={1080} height={720} />
      <Composition id="Ep66-1" component={Ep66_1} defaultProps={{ withAudio: false }} durationInFrames={epFrames(EP1)} fps={30} width={1080} height={1920} />
      <Composition id="Ep66-2" component={Ep66_2} defaultProps={{ withAudio: false }} durationInFrames={epFrames(EP2)} fps={30} width={1080} height={1920} />
      <Composition id="TretiyCover" component={TretiyCover} defaultProps={{ variant: "cover" as const }} durationInFrames={1} fps={30} width={1080} height={1920} />
      <Composition id="TretiyThumb" component={TretiyCover} defaultProps={{ variant: "thumb" as const }} durationInFrames={1} fps={30} width={1280} height={720} />
      <Composition id="Cam1" component={Cam1} defaultProps={{ withAudio: false }} durationInFrames={CAM1_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="DbCast" component={DbCast} durationInFrames={60} fps={30} width={1080} height={1920} />
      <Composition id="Tur1" component={Tur1} defaultProps={{ withAudio: false }} durationInFrames={TUR1_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Tur2" component={Tur2} defaultProps={{ withAudio: false }} durationInFrames={TUR2_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Kira" component={Kira} durationInFrames={KIRA_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="KiraStory" component={KiraStory} durationInFrames={KIRA_STORY_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Zima" component={Zima} durationInFrames={ZIMA_FRAMES} fps={30} width={1920} height={1080} />
      <Composition id="Elka" component={Elka} durationInFrames={ELKA_FRAMES} fps={25} width={1920} height={1080} />
      <Composition id="KiraQR" component={KiraQR} durationInFrames={KIRAQR_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="TurTest" component={TurTest} defaultProps={{ v: 0 }} durationInFrames={60} fps={30} width={1080} height={1920} />
      <Composition id="AnimeTest" component={AnimeTest} defaultProps={{ v: 0 }} durationInFrames={60} fps={30} width={1080} height={1920} />
      <Composition id="Zom1Cover" component={Zom1Cover} durationInFrames={1} fps={30} width={1080} height={1920} />
      <Composition id="Zom1" component={Zom1} defaultProps={{ withAudio: false }} durationInFrames={ZOM1_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Bee1" component={Bee1} defaultProps={{ withAudio: false }} durationInFrames={BEE1_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Db4Cover" component={Db4Cover} durationInFrames={1} fps={30} width={1080} height={1920} />
      <Composition id="Db4Thumb" component={Db4Cover} defaultProps={{ wide: true }} durationInFrames={1} fps={30} width={1280} height={720} />
      <Composition id="Podval3bCover" component={Podval3bCover} durationInFrames={1} fps={30} width={1080} height={1920} />
      <Composition id="Podval3bThumb" component={Podval3bCover} defaultProps={{ wide: true }} durationInFrames={1} fps={30} width={1280} height={720} />
      <Composition id="Db3Cover" component={Db3Cover} durationInFrames={1} fps={30} width={1080} height={1920} />
      <Composition id="Db3Thumb" component={Db3Cover} defaultProps={{ wide: true }} durationInFrames={1} fps={30} width={1280} height={720} />
      <Composition id="Podval2bCover" component={PodvalCover} defaultProps={{ variant: "cover" as const, ep: "2b" as const }} durationInFrames={1} fps={30} width={1080} height={1920} />
      <Composition id="Podval2bThumb" component={PodvalCover} defaultProps={{ variant: "thumb" as const, ep: "2b" as const }} durationInFrames={1} fps={30} width={1280} height={720} />
      <Composition id="Db2Cover" component={Db2Cover} durationInFrames={1} fps={30} width={1080} height={1920} />
      <Composition id="HantaCover" component={HantaCover} defaultProps={{ wide: false }} durationInFrames={1} fps={24} width={1080} height={1920} />
      <Composition id="HantaThumb" component={HantaCover} defaultProps={{ wide: true }} durationInFrames={1} fps={24} width={1280} height={720} />
      <Composition id="PetrHeads" component={PetrHeads} durationInFrames={1} fps={30} width={3000} height={3300} />
      <Composition id="PetrCover" component={PetrCover} durationInFrames={1} fps={30} width={1080} height={1920} />
      <Composition id="PetrKeys" component={PetrKeys} durationInFrames={1} fps={30} width={1080} height={1920} />
      <Composition id="Petr1" component={Petr1} defaultProps={{ withAudio: false }} durationInFrames={PETR1_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Moroz1" component={Moroz1} defaultProps={{ withAudio: false }} durationInFrames={MOROZ1_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Hanta1" component={Hanta1} defaultProps={{ withAudio: false, stills: false }} durationInFrames={HANTA1_FRAMES} fps={24} width={1080} height={1920} />
      <Composition id="Db2CoverTT" component={Db2Cover} defaultProps={{ tiktok: true }} durationInFrames={1} fps={30} width={1080} height={1920} />
      <Composition id="Db2Thumb" component={Db2Cover} defaultProps={{ wide: true }} durationInFrames={1} fps={30} width={1280} height={720} />
      <Composition id="Db3" component={Db3} defaultProps={{ withAudio: false }} durationInFrames={DB3_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Podval3b" component={Podval3b} defaultProps={{ withAudio: false }} durationInFrames={PODVAL3B_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Db4" component={Db4} defaultProps={{ withAudio: false }} durationInFrames={DB4_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Podval2b" component={Podval2b} defaultProps={{ withAudio: false }} durationInFrames={PODVAL2B_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Db2" component={Db2} defaultProps={{ withAudio: false }} durationInFrames={DB2_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Db1" component={Db1} defaultProps={{ withAudio: false }} durationInFrames={DB1_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Svet4" component={Svet4} defaultProps={{ withAudio: false }} durationInFrames={SVET4_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Svet3" component={Svet3} defaultProps={{ withAudio: false }} durationInFrames={SVET3_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Svet2" component={Svet2} defaultProps={{ withAudio: false }} durationInFrames={SVET2_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Svet1" component={Svet1} defaultProps={{ withAudio: false }} durationInFrames={SVET1_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Podval3" component={Podval3} defaultProps={{ withAudio: false }} durationInFrames={PODVAL3_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Podval2" component={Podval2} defaultProps={{ withAudio: false }} durationInFrames={PODVAL2_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Podval2Cover" component={PodvalCover} defaultProps={{ variant: "cover" as const, ep: 2 as const }} durationInFrames={1} fps={30} width={1080} height={1920} />
      <Composition id="Podval2Thumb" component={PodvalCover} defaultProps={{ variant: "thumb" as const, ep: 2 as const }} durationInFrames={1} fps={30} width={1280} height={720} />
      <Composition id="Podval1Cover" component={PodvalCover} defaultProps={{ variant: "cover" as const }} durationInFrames={1} fps={30} width={1080} height={1920} />
      <Composition id="Podval1Thumb" component={PodvalCover} defaultProps={{ variant: "thumb" as const }} durationInFrames={1} fps={30} width={1280} height={720} />
      <Composition id="Podval1" component={Podval1} defaultProps={{ withAudio: false }} durationInFrames={PODVAL1_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Bunker3" component={Bunker3} defaultProps={{ withAudio: false }} durationInFrames={BUNKER3_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Bunker3Cover" component={BunkerCover} defaultProps={{ variant: "cover" as const, ep: 3 as const }} durationInFrames={1} fps={30} width={1080} height={1920} />
      <Composition id="Bunker3Thumb" component={BunkerCover} defaultProps={{ variant: "thumb" as const, ep: 3 as const }} durationInFrames={1} fps={30} width={1280} height={720} />
      <Composition id="Bunker2" component={Bunker2} defaultProps={{ withAudio: false }} durationInFrames={BUNKER2_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Bunker2Cover" component={BunkerCover} defaultProps={{ variant: "cover" as const, ep: 2 as const }} durationInFrames={1} fps={30} width={1080} height={1920} />
      <Composition id="Bunker2Thumb" component={BunkerCover} defaultProps={{ variant: "thumb" as const, ep: 2 as const }} durationInFrames={1} fps={30} width={1280} height={720} />
      <Composition id="Bunker1Cover" component={BunkerCover} defaultProps={{ variant: "cover" as const, ep: 1 as const }} durationInFrames={1} fps={30} width={1080} height={1920} />
      <Composition id="Bunker1Thumb" component={BunkerCover} defaultProps={{ variant: "thumb" as const, ep: 1 as const }} durationInFrames={1} fps={30} width={1280} height={720} />
      <Composition id="Bunker1" component={Bunker1} defaultProps={{ withAudio: false }} durationInFrames={BUNKER1_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Tretiy" component={Tretiy} defaultProps={{ withAudio: false }} durationInFrames={TRETIY_FRAMES} fps={30} width={1080} height={1920} />
    </>
  );
};
