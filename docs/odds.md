# Harbor Exchange movement model

One million turns across 100 shuffled voyages with seed 782345 produced 1168971 rolls. A player uses a held pass first, otherwise attempts doubles until release. Money and insolvency are excluded. Actual player choices can change the distribution.

[Dice matrix](dice-counts.csv) gives exact counts out of 36 before special effects. [Turn matrix](turn-counts.csv) records observed start-to-end transitions including doubles, detention and card chains. Divide each entry by its row sum for a conditional probability. An empty row means no turns started there. A visit counts each landing, including intermediate cards and transfers. Multiple visits can happen in a turn. Waiting in jail only counts as an end position.

| Index | Space | Visits per 100 turns | End of turn |
|---|---|---:|---:|
| 0 | Home Port | 3.224 | 2.665% |
| 1 | Net Loft | 2.681 | 2.293% |
| 2 | Fish Hall | 2.719 | 2.240% |
| 3 | Harbor Fortune | 2.496 | 1.149% |
| 4 | Cannery | 2.510 | 2.082% |
| 5 | Reef Line | 2.864 | 2.420% |
| 6 | Community Fund | 2.550 | 1.462% |
| 7 | Daybreak | 2.771 | 2.354% |
| 8 | Dock Tax | 2.679 | 2.235% |
| 9 | East Dock | 2.505 | 2.113% |
| 10 | Fish Market | 2.758 | 2.280% |
| 11 | Sun Wharf | 2.413 | 2.014% |
| 12 | Port Jail | 6.937 | 12.016% |
| 13 | Tidal Power | 2.411 | 2.008% |
| 14 | Pilot Pier | 2.925 | 2.474% |
| 15 | Bay Line | 2.825 | 2.405% |
| 16 | Sail Loft | 3.193 | 2.722% |
| 17 | Harbor Fortune | 3.136 | 1.503% |
| 18 | Shipyard | 3.236 | 2.780% |
| 19 | Cargo Tax | 3.126 | 2.738% |
| 20 | Free Anchorage | 3.791 | 3.220% |
| 21 | Lime Bay | 3.267 | 2.831% |
| 22 | Community Fund | 3.197 | 1.828% |
| 23 | Tea Dock | 3.017 | 2.588% |
| 24 | Tea Market | 3.519 | 2.952% |
| 25 | Cape Line | 3.326 | 2.811% |
| 26 | Spice Hall | 2.993 | 2.486% |
| 27 | Fresh Water | 3.045 | 2.581% |
| 28 | West Pier | 3.050 | 2.544% |
| 29 | Port Patrol | 3.088 | 0.000% |
| 30 | Spice Market | 3.102 | 2.595% |
| 31 | Star Quay | 3.224 | 2.762% |
| 32 | Port Tax | 3.079 | 2.544% |
| 33 | Night Port | 2.977 | 2.510% |
| 34 | Harbor Fortune | 2.778 | 1.276% |
| 35 | Gulf Line | 2.825 | 2.387% |
| 36 | Salt Pier | 2.527 | 2.066% |
| 37 | Community Fund | 2.606 | 1.500% |
| 38 | Pearl Bay | 2.749 | 2.274% |
| 39 | Deep Port | 2.699 | 2.294% |
