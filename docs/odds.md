# Harbor Exchange movement model

One million turns across 100 shuffled voyages with seed 782345 produced 1169935 rolls. A player uses a held pass first, otherwise attempts doubles until release. Money and insolvency are excluded. Actual player choices can change the distribution.

[Dice matrix](dice-counts.csv) gives exact counts out of 36 before special effects. [Turn matrix](turn-counts.csv) records observed start-to-end transitions including doubles, detention and card chains. Divide each entry by its row sum for a conditional probability. An empty row means no turns started there. A visit counts each landing, including intermediate cards and transfers. Multiple visits can happen in a turn. Waiting in jail only counts as an end position.

| Index | Space | Visits per 100 turns | End of turn |
|---|---|---:|---:|
| 0 | Home Port | 3.457 | 2.968% |
| 1 | Net Loft | 2.371 | 1.930% |
| 2 | Community Fund | 2.424 | 1.815% |
| 3 | Fish Hall | 2.419 | 1.978% |
| 4 | Dock Tax | 2.569 | 2.149% |
| 5 | Reef Line | 3.325 | 2.770% |
| 6 | Cannery | 2.535 | 2.153% |
| 7 | Harbor Fortune | 2.576 | 0.793% |
| 8 | Salt Pier | 2.585 | 2.198% |
| 9 | East Dock | 2.592 | 2.210% |
| 10 | Port Jail | 6.934 | 11.849% |
| 11 | Daybreak Quay | 3.017 | 2.540% |
| 12 | Tidal Power | 3.053 | 2.540% |
| 13 | Sun Wharf | 2.603 | 2.196% |
| 14 | Lime Bay | 2.840 | 2.400% |
| 15 | Bay Line | 3.163 | 2.703% |
| 16 | Pilot Pier | 3.171 | 2.698% |
| 17 | Community Fund | 3.110 | 2.349% |
| 18 | Sail Loft | 3.364 | 2.865% |
| 19 | Shipyard | 3.355 | 2.915% |
| 20 | Free Anchorage | 3.313 | 2.812% |
| 21 | Tea Dock | 3.118 | 2.658% |
| 22 | Harbor Fortune | 3.249 | 1.021% |
| 23 | Spice Hall | 3.032 | 2.538% |
| 24 | West Pier | 3.560 | 3.019% |
| 25 | Cape Line | 3.429 | 2.875% |
| 26 | Star Quay | 3.012 | 2.531% |
| 27 | Night Port | 3.007 | 2.493% |
| 28 | Fresh Water | 3.107 | 2.600% |
| 29 | Pearl Bay | 2.885 | 2.375% |
| 30 | Port Patrol | 2.964 | 0.000% |
| 31 | Deep Port | 3.010 | 2.491% |
| 32 | Regatta Club | 2.937 | 2.549% |
| 33 | Community Fund | 3.026 | 2.170% |
| 34 | Admiral’s Walk | 2.796 | 2.411% |
| 35 | Gulf Line | 2.697 | 2.222% |
| 36 | Harbor Fortune | 2.580 | 0.797% |
| 37 | Beacon Point | 2.423 | 1.942% |
| 38 | Cargo Tax | 2.448 | 2.088% |
| 39 | Crown Harbor | 2.929 | 2.388% |
