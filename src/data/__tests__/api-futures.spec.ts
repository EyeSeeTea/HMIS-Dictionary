import { anything, capture, fnmock, instance, verify, when } from "@johanblumenberg/ts-mockito";
import { describe, expect, it } from "vitest";
import { apiToFuture } from "$/data/api-futures";
import { CancelableResponse } from "$/types/d2-api";

describe("apiToFuture", () => {
    it("returns the data of the response", async () => {
        const request = givenRequest();
        const future = apiToFuture(request.response);
        const onSuccess = fnmock<(value: string) => void>();

        future.run(instance(onSuccess), () => {});
        request.resolve("some-data");
        await flushPromises();

        verify(onSuccess("some-data")).called();
    });

    it("reports the error of a failed request", async () => {
        const request = givenRequest();
        const error = new Error("Some request error");
        const onError = fnmock<(error: Error) => void>();

        apiToFuture(request.response).run(() => {}, instance(onError));
        request.fail(error);
        await flushPromises();

        verify(onError(error)).called();
    });

    it("reports the message DHIS2 gives for a failed request", async () => {
        const error = givenHttpError("Internal Server Error", { message: "Query failed" });

        const reported = await getReportedError(error);

        expect(reported.message).toBe("Query failed");
    });

    it("keeps the HTTP status next to the DHIS2 message", async () => {
        const error = givenHttpError("Internal Server Error", { message: "Query failed" });

        const reported = await getReportedError(error);

        expect(reported).toMatchObject({ response: { status: 500 } });
    });

    it("keeps the HTTP error when the response has no DHIS2 message", async () => {
        const error = givenHttpError("Bad Gateway", "<html>Bad Gateway</html>");

        const reported = await getReportedError(error);

        expect(reported).toBe(error);
    });

    /* The fetch backend aborts the request and wraps the AbortError in an HttpError, so the
       rejection is not recognizable as a cancellation by its type or its name. */
    it("reports no error when the request is cancelled", async () => {
        const abortError = new Error("AbortError: signal is aborted without reason");
        const request = givenRequest({ onCancel: reject => reject(abortError) });
        const onError = fnmock<(error: Error) => void>();

        const cancel = apiToFuture(request.response).run(() => {}, instance(onError));
        cancel?.();
        await flushPromises();

        verify(request.cancel()).once();
        verify(onError(anything())).never();
    });
});

function givenRequest(options: { onCancel?: (reject: (error: Error) => void) => void } = {}) {
    let resolveResponse: (data: string) => void = () => {};
    let rejectResponse: (error: Error) => void = () => {};

    const promise = new Promise<{ status: number; data: string; headers: Record<string, string> }>(
        (resolve, reject) => {
            resolveResponse = data => resolve({ status: 200, data: data, headers: {} });
            rejectResponse = reject;
        }
    );

    const cancel = fnmock<() => void>();
    when(cancel()).thenCall(() => options.onCancel?.(rejectResponse));
    const response = CancelableResponse.build({
        response: () => promise,
        cancel: instance(cancel),
    });

    return {
        response: response,
        cancel: cancel,
        resolve: (data: string) => resolveResponse(data),
        fail: (error: Error) => rejectResponse(error),
    };
}

function givenHttpError(statusText: string, body: unknown): Error {
    return Object.assign(new Error(statusText), { response: { status: 500, data: body } });
}

async function getReportedError(requestError: Error): Promise<Error> {
    const request = givenRequest();
    const onError = fnmock<(error: Error) => void>();

    apiToFuture(request.response).run(() => {}, instance(onError));
    request.fail(requestError);
    await flushPromises();

    const [reported] = capture(onError).last();
    return reported;
}

function flushPromises(): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, 0));
}
