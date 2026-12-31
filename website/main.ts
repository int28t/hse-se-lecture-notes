import { connect } from "./telegram";
void connect().finally(() => import("./app"));
