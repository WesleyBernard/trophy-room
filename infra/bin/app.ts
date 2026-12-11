import { App } from 'aws-cdk-lib';
import { buildApp } from '../lib/app';

// Entry point for the CDK CLI (see "app" in cdk.json). All wiring lives in
// lib/app.ts so tests can build the identical app.
buildApp(new App());
