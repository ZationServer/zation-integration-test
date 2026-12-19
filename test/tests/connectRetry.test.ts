/*
Author: Ing. Luca Gian Scaringella
GitHub: LucaCode
Copyright(c) Ing. Luca Gian Scaringella
 */

import {Client} from "zation-client";
import {clientConfig} from "../index.test";
import {slowConnects} from "../../src/api/databoxes/slowConnect";
import * as assert from "assert";

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const waitUntil = async (condition: () => boolean, timeout: number) => {
    const start = Date.now();
    while(!condition()) {
        if(Date.now() - start > timeout) throw new Error('Condition not reached in time.');
        await wait(20);
    }
};

const RESPONSE_TIMEOUT = 500;

describe('Databox connect retry tests', function() {
    this.timeout(15000);

    //the server answers the connect after the response timeout of the client
    const client = Client.create({...clientConfig, responseTimeout: RESPONSE_TIMEOUT});

    before(() => client.connect());
    after(() => client.disconnect());

    it('Should connect again while the socket stays connected when the first connect got no answer in time.', async () => {
        slowConnects['first'] = {late: 1, delay: RESPONSE_TIMEOUT * 3, refuse: false, checks: 0};
        const db = client.databox('slowConnect');
        await assert.rejects(db.connect('first'), (err: any) => err.getRawError().name === 'TimeoutError');
        assert.strictEqual(db.isActive(), true);
        assert.strictEqual(client.connected, true);

        await waitUntil(() => db.isConnected(), 5000);
        assert.deepStrictEqual(db.data, {member: 'first'});
        assert.strictEqual(slowConnects['first'].checks, 2);
        await db.disconnect();
    });

    it('Should connect again when the connect after a socket reconnect got no answer in time.', async () => {
        slowConnects['again'] = {late: 0, delay: RESPONSE_TIMEOUT * 3, refuse: false, checks: 0};
        const db = client.databox('slowConnect');
        await db.connect('again');
        assert.deepStrictEqual(db.data, {member: 'again'});

        slowConnects['again'].late = 1;
        client.disconnect();
        await wait(100);
        await client.connect();
        await waitUntil(() => slowConnects['again'].checks === 2, 3000);
        await wait(RESPONSE_TIMEOUT + 100);
        assert.strictEqual(db.isConnected(), false);

        await waitUntil(() => db.isConnected(), 5000);
        assert.strictEqual(slowConnects['again'].checks, 3);
        assert.deepStrictEqual(db.data, {member: 'again'});
        await db.disconnect();
    });

    it('Should not connect again after a refused connect.', async () => {
        slowConnects['refused'] = {late: 0, delay: 0, refuse: true, checks: 0};
        const db = client.databox('slowConnect');
        await assert.rejects(db.connect('refused'));
        await wait(2500);
        assert.strictEqual(slowConnects['refused'].checks, 1);
        assert.strictEqual(db.isConnected(), false);
        await db.disconnect();
    });

    it('Should stop to connect again on disconnect.', async () => {
        slowConnects['released'] = {late: 1, delay: RESPONSE_TIMEOUT * 3, refuse: false, checks: 0};
        const db = client.databox('slowConnect');
        await assert.rejects(db.connect('released'));
        await db.disconnect();
        await wait(2500);
        assert.strictEqual(slowConnects['released'].checks, 1);
        assert.strictEqual(db.isConnected(), false);
    });
});
