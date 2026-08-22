// Account rotation: an account holds a trading position for one shift, hands its inventory to the
// next account in that position, then sits out until its turn comes round again.

// Accounts that take turns on one trading position. Four six-hour shifts fill a day exactly, so a
// position is never idle and an account is online a quarter of the time.
export const SHIFT_HOURS = 6;
export const ACCOUNTS_PER_POSITION = 24 / SHIFT_HOURS;

// Positions do not hand over together. Position i changes account i*this many minutes past its
// nominal slot, so a synchronised fleet-wide identity change never happens - the drain of a bot's
// remaining trades only spreads handovers when there are trades to drain, which at quiet hours
// there are not.
export const HANDOVER_STAGGER_MINUTES = 10;

// Warm clones parked READY per host. A handover is then a fingerprint write and a boot; cutting the
// clone is a multi-gigabyte copy and never belongs in that path.
export const WARM_HOST_SLOTS_PER_HOST = 2;
