// Optional loopback-only fixture for replaying tests against an extracted package.
import * as runtime from '/__iwer/runtime.js';
import {installSimulator} from '../src/simulator.js';
installSimulator(runtime);
await import('../src/app.js');
