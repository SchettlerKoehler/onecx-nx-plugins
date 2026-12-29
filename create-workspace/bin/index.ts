#!/usr/bin/env node

import { main } from './create';
import { reportFailure } from './report-failure';

main().catch(reportFailure);
