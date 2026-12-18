import { act, renderHook } from "@testing-library/react-native";

import { useEnrolmentRequestForm } from "./useEnrolmentRequestForm";

const confirmed = jest.fn().mockResolvedValue(true);

describe("useEnrolmentRequestForm", () => {
  it("starts empty, without visible errors", async () => {
    const { result } = await renderHook(() =>
      useEnrolmentRequestForm({ onSubmit: jest.fn(), confirm: confirmed }),
    );

    expect(result.current.form).toEqual({ profileIds: [], message: "" });
    expect(result.current.errors).toEqual({});
  });

  it("does not send an invalid form and shows its errors", async () => {
    const onSubmit = jest.fn();
    const { result } = await renderHook(() =>
      useEnrolmentRequestForm({ onSubmit, confirm: confirmed }),
    );

    const sent = await act(() => result.current.submit());

    expect(sent).toBe(false);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(result.current.errors.profileIds).toBe("Choose who would attend");
  });

  it("sends a valid form", async () => {
    const onSubmit = jest.fn().mockResolvedValue(undefined);
    const { result } = await renderHook(() =>
      useEnrolmentRequestForm({ onSubmit, confirm: confirmed }),
    );

    await act(() => {
      result.current.updateField("profileIds", ["anna"]);
    });
    const sent = await act(() => result.current.submit());

    expect(sent).toBe(true);
    expect(onSubmit).toHaveBeenCalledWith({
      profileIds: ["anna"],
      message: "",
    });
  });

  it("returns false when sending fails", async () => {
    const onSubmit = jest.fn().mockRejectedValue(new Error("boom"));
    const { result } = await renderHook(() =>
      useEnrolmentRequestForm({ onSubmit, confirm: confirmed }),
    );

    await act(() => {
      result.current.updateField("profileIds", ["anna"]);
    });
    const sent = await act(() => result.current.submit());

    expect(sent).toBe(false);
  });

  it("asks for the second confirmation with the form before sending", async () => {
    const onSubmit = jest.fn().mockResolvedValue(undefined);
    const confirm = jest.fn().mockResolvedValue(true);
    const { result } = await renderHook(() =>
      useEnrolmentRequestForm({ onSubmit, confirm }),
    );

    await act(() => {
      result.current.updateField("profileIds", ["anna"]);
    });
    await act(() => result.current.submit());

    expect(confirm).toHaveBeenCalledWith({ profileIds: ["anna"], message: "" });
    expect(onSubmit).toHaveBeenCalled();
  });

  it("does not send when the confirmation is cancelled, and keeps the form", async () => {
    const onSubmit = jest.fn();
    const confirm = jest.fn().mockResolvedValue(false);
    const { result } = await renderHook(() =>
      useEnrolmentRequestForm({ onSubmit, confirm }),
    );

    await act(() => {
      result.current.updateField("profileIds", ["anna"]);
      result.current.updateField("message", "Hello");
    });
    const sent = await act(() => result.current.submit());

    expect(sent).toBe(false);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(result.current.form).toEqual({
      profileIds: ["anna"],
      message: "Hello",
    });
  });

  it("does not ask for confirmation when the form has errors", async () => {
    const confirm = jest.fn();
    const { result } = await renderHook(() =>
      useEnrolmentRequestForm({ onSubmit: jest.fn(), confirm }),
    );

    await act(() => result.current.submit());

    expect(confirm).not.toHaveBeenCalled();
  });
});
