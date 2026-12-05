import { anything, fnmock, instance, verify, when } from "@johanblumenberg/ts-mockito";
import { describe, it } from "vitest";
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

function flushPromises(): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, 0));
}
