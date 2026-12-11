import { App } from 'aws-cdk-lib';
import { stages } from '../lib/config';
import { TrophyRoomStage } from '../lib/trophy-room-stage';

const app = new App();

// Temporary: stages are created directly so we can synth and inspect them.
// Once the pipeline exists, it will own these stages and this file will
// create only the pipeline stack.
new TrophyRoomStage(app, 'Dev', { config: stages.dev });
new TrophyRoomStage(app, 'Prod', { config: stages.prod });
