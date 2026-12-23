import { getDocumentAsync } from "expo-document-picker";
import { isAvailableAsync, shareAsync } from "expo-sharing";
import { pick, send } from "../src/data/deviceFiles";
import { openCipher } from "../src/data/cipher";

const mockDelete = jest.fn();
jest.mock("expo-document-picker", () => ({ getDocumentAsync: jest.fn() }));
jest.mock("expo-sharing", () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));
jest.mock("expo-print", () => ({
  printToFileAsync: async () => ({ uri: "file:///cache/report.pdf" }),
}));
jest.mock("expo-crypto", () => ({ randomUUID: () => "sample" }));
jest.mock("expo-file-system", () => ({
  Paths: { cache: { uri: "file:///cache/" } },
  File: class {
    exists = true;
    size = 3;
    uri: string;
    constructor(path: string, name?: string) {
      this.uri = name ? "file:///cache/" + name : path;
    }
    bytesSync() {
      return Uint8Array.of(1, 2, 3);
    }
    create() {}
    async write() {}
    delete() {
      mockDelete(this.uri);
    }
  },
}));

beforeEach(() => jest.clearAllMocks());
it("handles picker cancellation and permission refusal without touching original files", async () => {
  const picker = jest.mocked(getDocumentAsync);
  picker.mockResolvedValueOnce({ canceled: true, assets: null });
  expect(await pick("rows")).toBeNull();
  picker.mockRejectedValueOnce(new Error("denied"));
  await expect(pick("backup")).rejects.toThrow("denied");
  picker.mockResolvedValueOnce({
    canceled: false,
    assets: [{ uri: "content://outside/demo.csv", name: "demo.csv", lastModified: 1 }],
  });
  await expect(pick("rows")).rejects.toThrow();
  expect(mockDelete).not.toHaveBeenCalled();
  picker.mockResolvedValueOnce({
    canceled: false,
    assets: [{ uri: "file:///cache/bad.jpg", name: "bad.jpg", lastModified: 1 }],
  });
  await expect(pick("attachment")).rejects.toThrow();
  expect(mockDelete).toHaveBeenCalledWith("file:///cache/bad.jpg");
});
it("cleans temporary files when sharing is refused or the session locks during PDF creation", async () => {
  jest.mocked(isAvailableAsync).mockResolvedValue(true);
  jest.mocked(shareAsync).mockRejectedValueOnce(new Error("denied"));
  await expect(send("xlsx", Uint8Array.of(1), () => {})).rejects.toThrow("denied");
  expect(mockDelete).toHaveBeenCalledWith("file:///cache/Noto-sample.xlsx");
  let open = true;
  await expect(
    send("pdf", "<p>demo</p>", () => {
      if (!open) throw new Error("locked");
      open = false;
    }),
  ).rejects.toThrow("locked");
  expect(mockDelete).toHaveBeenCalledWith("file:///cache/report.pdf");
  expect(shareAsync).toHaveBeenCalledTimes(1);
});
it("rejects missing SQLCipher and any database readable with the wrong key", () => {
  const closeSync = jest.fn();
  const create = (version: boolean) => () => ({
    closeSync,
    execSync: jest.fn(),
    getAllSync: jest.fn().mockReturnValue(version ? [{ cipher_version: "test" }] : []),
    isInTransactionSync: jest.fn(),
    runSync: jest.fn(),
  });
  const random = () => new Uint8Array(32);
  expect(() => openCipher(create(false), "a".repeat(64), random)).toThrow(
    "Cipher initialization failed",
  );
  expect(() => openCipher(create(true), "a".repeat(64), random)).toThrow("Wrong key probe failed");
  expect(closeSync).toHaveBeenCalledTimes(3);
});
