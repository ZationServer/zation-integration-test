/*
Author: Ing. Luca Gian Scaringella
GitHub: LucaCode
Copyright(c) Ing. Luca Gian Scaringella
 */

import {Databox, DbInConnection, FetchRequest, Register} from "zation-server";

/**
 * Per member: how many of the next connects are answered late (by the delay)
 * or refused, and how many connects reached the access check.
 */
export const slowConnects: Record<string, {late: number, delay: number, refuse: boolean, checks: number}> = {};

/**
 * A Databox whose access check answers the next connects of a member late (a loaded server).
 */
@Register()
@Databox.Config({
    access: async (_socket, {member}) => {
        const state = slowConnects[member];
        if(!state) return true;
        state.checks++;
        if(state.late > 0) {
            state.late--;
            await new Promise(resolve => setTimeout(resolve, state.delay));
        }
        return !state.refuse;
    }
})
export class SlowConnectDatabox extends Databox<{member: string}>
{
    protected async singleFetch(request: FetchRequest, connection: DbInConnection<string>) {
        return {member: connection.member};
    }
}
