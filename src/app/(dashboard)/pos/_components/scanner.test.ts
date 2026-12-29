// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { pressKey, scan } from "@/test/keyboard";

import { useCheckoutScanGuard } from "./useCheckoutScanGuard";
import { normalizeScannedCode, useScanInput } from "./useScanInput";
import { useScannerKeys } from "./useScannerKeys";

const JAN = "4901234567894";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = "";
});

describe("useCheckoutScanGuard: quét mã khi hộp thanh toán đang mở", () => {
  function setup(active = true, cashReceived: number | null = null) {
    const setCashReceived = vi.fn();
    const onBlocked = vi.fn();
    const hook = renderHook(
      (props: { active: boolean; cashReceived: number | null }) =>
        useCheckoutScanGuard({ ...props, setCashReceived, onBlocked }),
      { initialProps: { active, cashReceived } },
    );
    return { ...hook, setCashReceived, onBlocked };
  }

  it("nuốt Enter của máy quét để không chốt đơn, và trả ô tiền về giá trị trước lúc quét", () => {
    const { rerender, setCashReceived, onBlocked } = setup(true, 5000);
    // Nút "Xác nhận" đang focus: Enter tới được nó là thành một cú bấm
    const confirm = vi.fn();
    document.body.addEventListener("keydown", (event) => {
      if (event.key === "Enter") confirm();
    });

    pressKey("4", 1000);
    // Mã vạch đang được gõ vào ô "Khách đưa"
    rerender({ active: true, cashReceived: 4_901_234_567_894 });
    const enter = scan(JAN.slice(1), 1010);

    expect(enter?.defaultPrevented).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
    expect(setCashReceived).toHaveBeenLastCalledWith(5000);
    expect(onBlocked).toHaveBeenCalledTimes(1);
  });

  it("dọn ô tiền thêm một lần sau Enter, phòng bộ gõ tiếng Nhật chốt chữ muộn", () => {
    const { setCashReceived } = setup(true, null);

    scan(JAN, 1000);
    setCashReceived.mockClear();
    vi.advanceTimersByTime(80);

    expect(setCashReceived).toHaveBeenCalledWith(null);
  });

  it("máy quét không gửi Enter: hết chuỗi phím nhanh thì vẫn trả ô tiền về như cũ", () => {
    const { setCashReceived, onBlocked } = setup(true, 2000);

    scan(JAN, 1000, { enter: false });
    expect(onBlocked).not.toHaveBeenCalled();

    vi.advanceTimersByTime(150);
    expect(setCashReceived).toHaveBeenCalledWith(2000);
    expect(onBlocked).toHaveBeenCalledTimes(1);
  });

  it("thu ngân gõ tay số tiền rồi Enter thì không bị chặn", () => {
    const { setCashReceived, onBlocked } = setup();

    const enter = scan("13000", 1000, { gap: 180 });

    expect(enter?.defaultPrevented).toBe(false);
    vi.advanceTimersByTime(500);
    expect(onBlocked).not.toHaveBeenCalled();
    expect(setCashReceived).not.toHaveBeenCalled();
  });

  it("Enter chậm sau một chuỗi phím nhanh là của người, không phải máy quét", () => {
    const { onBlocked } = setup();

    scan("12", 1000, { enter: false });
    const enter = pressKey("Enter", 1400);

    expect(enter.defaultPrevented).toBe(false);
    expect(onBlocked).not.toHaveBeenCalled();
  });

  it("giữ phím (auto-repeat) không bị coi là máy quét", () => {
    const { onBlocked } = setup();

    for (let i = 0; i < 10; i += 1) pressKey("0", 1000 + i * 30, document.body, { repeat: true });
    vi.advanceTimersByTime(500);

    expect(onBlocked).not.toHaveBeenCalled();
  });

  it("hộp thoại đóng thì không can thiệp", () => {
    const { setCashReceived, onBlocked } = setup(false);

    const enter = scan(JAN, 1000);
    vi.advanceTimersByTime(500);

    expect(enter?.defaultPrevented).toBe(false);
    expect(onBlocked).not.toHaveBeenCalled();
    expect(setCashReceived).not.toHaveBeenCalled();
  });
});

describe("useScannerKeys: quét khi con trỏ không nằm trong ô nhập", () => {
  function setup(enabled = true) {
    const onScan = vi.fn();
    renderHook(() => useScannerKeys(onScan, enabled));
    return onScan;
  }

  it("gom chuỗi phím nhanh thành một mã và chặn Enter của máy quét", () => {
    const onScan = setup();

    const enter = scan(JAN, 1000);

    expect(onScan).toHaveBeenCalledWith(JAN);
    expect(enter?.defaultPrevented).toBe(true);
  });

  it("gõ tay chậm rồi Enter thì không tính là quét, Enter đi tiếp bình thường", () => {
    const onScan = setup();

    const enter = scan("ABC", 1000, { gap: 200 });

    expect(onScan).not.toHaveBeenCalled();
    expect(enter?.defaultPrevented).toBe(false);
  });

  it("mã ngắn hơn 3 ký tự bị bỏ qua", () => {
    const onScan = setup();

    scan("12", 1000);

    expect(onScan).not.toHaveBeenCalled();
  });

  it("hai lần quét liên tiếp ra hai mã riêng, không dính vào nhau", () => {
    const onScan = setup();

    scan("AAA111", 1000);
    scan("BBB222", 3000);

    expect(onScan.mock.calls).toEqual([["AAA111"], ["BBB222"]]);
  });

  it("phím gõ lẻ từ trước không dính vào mã quét sau đó", () => {
    const onScan = setup();

    pressKey("x", 1000);
    pressKey("y", 1500);
    scan("AAA111", 3000);

    expect(onScan.mock.calls).toEqual([["AAA111"]]);
  });

  it("phím gõ trong ô nhập thì để ô đó tự xử lý", () => {
    const onScan = setup();
    const input = document.body.appendChild(document.createElement("input"));

    const enter = scan(JAN, 1000, { target: input });

    expect(onScan).not.toHaveBeenCalled();
    expect(enter?.defaultPrevented).toBe(false);
  });

  it("phím điều khiển (Shift, mũi tên) không lẫn vào mã", () => {
    const onScan = setup();

    pressKey("Shift", 1000);
    pressKey("A", 1010);
    pressKey("B", 1020);
    pressKey("ArrowLeft", 1030);
    pressKey("C", 1040);
    pressKey("Enter", 1050);

    expect(onScan).toHaveBeenCalledWith("ABC");
  });

  it("tắt thì không bắt phím", () => {
    const onScan = setup(false);

    scan(JAN, 1000);

    expect(onScan).not.toHaveBeenCalled();
  });
});

describe("useScanInput: ô tìm của quầy", () => {
  function setup(value: string) {
    const onSubmit = vi.fn();
    const { result } = renderHook(() => useScanInput(() => value, onSubmit));
    const press = (key: string, at: number, composing = false) => {
      const event = {
        key,
        timeStamp: at,
        keyCode: composing ? 229 : 0,
        nativeEvent: { isComposing: composing },
        preventDefault: vi.fn(),
      };
      result.current.onKeyDown(event as unknown as React.KeyboardEvent<HTMLInputElement>);
      return event;
    };
    const type = (text: string, startAt: number, gap: number) => {
      [...text].forEach((char, index) => press(char, startAt + index * gap));
      return startAt + text.length * gap;
    };
    return { onSubmit, press, type };
  }

  it("chuỗi phím nhanh + Enter là máy quét", () => {
    const { onSubmit, press, type } = setup(JAN);

    press("Enter", type(JAN, 1000, 10));

    expect(onSubmit).toHaveBeenCalledWith(JAN, true);
  });

  it("gõ tay rồi Enter là tìm kiếm thường", () => {
    const { onSubmit, press, type } = setup("ryzen");

    press("Enter", type("ryzen", 1000, 200));

    expect(onSubmit).toHaveBeenCalledWith("ryzen", false);
  });

  it("máy quét không gửi Enter: tự gửi sau khi hết chuỗi phím nhanh", () => {
    const { onSubmit, type } = setup(JAN);

    type(JAN, 1000, 10);
    expect(onSubmit).not.toHaveBeenCalled();

    vi.advanceTimersByTime(150);
    expect(onSubmit).toHaveBeenCalledWith(JAN, true);
  });

  it("bộ gõ tiếng Nhật: Enter chỉ chốt chữ, đợi chữ vào ô rồi mới gửi, đúng một lần", () => {
    const { onSubmit, press, type } = setup("ＮＧＰＣ０００２");

    const enter = press("Enter", type("NGPC0002", 1000, 10), true);

    expect(enter.preventDefault).not.toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
    vi.advanceTimersByTime(500);
    expect(onSubmit.mock.calls).toEqual([["ＮＧＰＣ０００２", true]]);
  });

  it("ô trống thì Enter không gửi gì", () => {
    const { onSubmit, press } = setup("   ");

    press("Enter", 1000);

    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe("normalizeScannedCode", () => {
  it.each([
    ["ＮＧＰＣ０００２", "NGPC0002", "ký tự toàn góc của bộ gõ tiếng Nhật"],
    ["pcーi5ー16", "PC-I5-16", "dấu trường âm thay cho gạch ngang"],
    ["pc–i5—16", "PC-I5-16", "các loại gạch ngang khác"],
    [" 4901 2345\t67894 ", JAN, "khoảng trắng"],
    ["ngpc0002", "NGPC0002", "chữ thường"],
  ])("%j thành %j (%s)", (raw, expected) => {
    expect(normalizeScannedCode(raw)).toBe(expected);
  });
});
