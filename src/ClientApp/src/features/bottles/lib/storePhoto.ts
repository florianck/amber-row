import { bottlesApi } from "../../../apiClient/apiClient";
import { callApi } from "../../../apiClient/appError";
import { downscalePhoto } from "./downscalePhoto";

export async function uploadPhoto(upload: Blob): Promise<string> {
  const stored = await callApi(bottlesApi.storePhoto({ photo: new File([upload], "photo", { type: upload.type }) }));
  return stored.key;
}

export async function storePhoto(photo: Blob): Promise<string> {
  return uploadPhoto(await downscalePhoto(photo));
}
