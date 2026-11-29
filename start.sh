#!/bin/bash

set -a
source .env
set +a

uvicorn app:app --port 8100