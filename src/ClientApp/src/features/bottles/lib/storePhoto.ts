import { bottlesApi } from "../../../apiClient/apiClient";
import { callApi } from "../../../apiClient/appError";
import { downscalePhoto } from "./downscalePhoto";

export async function storePhoto(photo: Blob): Promise<string> {
  const upload = await downscalePhoto(photo);
  const stored = await callApi(bottlesApi.storePhoto({ photo: new File([upload], "photo", { type: upload.type }) }));
  return stored.key;
}
