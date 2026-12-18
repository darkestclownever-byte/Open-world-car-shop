// A customer pays once; opening or closing the shop never awards money.
export function createMissionState() {
  return { money: 12500, customerServed: false };
}
export function serviceCustomer(state) {
  if (state.customerServed) return state;
  return { ...state, customerServed: true, money: state.money + 250 };
}
