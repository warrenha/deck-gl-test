#!/bin/bash

curl -N --fail-with-body --silent --show-error \
    -H 'User-Agent: deck-gl-test/0.1 (your-email@example.com)' \
    'https://ais.openwaters.io/v1/stream?bbox=49,-6,52,3&snapshot=1' \
    | sed -u -n 's/^data: //p' \
    | tee ais-snapshot.log
