import { opkit } from '../src/index.ts';

import { PreheatOven } from './operations/PreheatOven.ts';
import { CancelBaking } from './operations/CancelBaking.ts';
import { GetOvenStatus } from './operations/GetOvenStatus.ts';
import { SetTimer } from './operations/SetTimer.ts';
import { StartBakePizza } from './operations/StartBakePizza.ts';
import { UpdateOvenFirmware } from './operations/UpdateOvenFirmware.ts';
import { StopTimer } from './operations/StopTimer.ts';

const opkitApp = opkit(
  [
    PreheatOven,
    StartBakePizza,
    CancelBaking,
    GetOvenStatus,
    SetTimer,
    StopTimer,
    UpdateOvenFirmware,
  ],
  {
    openApi: {
      info: {
        title: 'Automated pizza oven API',
        version: '1',
        description: `This API provides programmatic access to control and monitor a smart pizza oven. It allows you to interact with the oven's cooking parameters, manage your order, and track the status of the pizza being prepared.
          
_This API is a simulated demo for the Opkit library._
          
## Authentication

Some operations require authentication with an API key. Use \`mykey\` as the API key. In the documentation UI, you can configure the API key in the __Authentication__ card by selecting __Auth Type > API key__ and entering the key in the input field that appears.`,
      },
    },
  }
);

export default opkitApp;
