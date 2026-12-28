import { handleArticlesApi } from "./routes/articles.api";
import { handleCheckingApi } from "./routes/checking.api";
import { handleCuttingApi } from "./routes/cutting.api";
import { handleHealthApi } from "./routes/health.api";
import { handleDepartmentExportsApi } from "./routes/department-exports.api";
import { handlePackingApi } from "./routes/packing.api";
import { handleStitchingApi } from "./routes/stitching.api";
import { handleContractorsApi } from "./routes/contractors.api";

export async function handleBackendApi(request: Request, env: unknown): Promise<Response | null> {
  const healthResponse = await handleHealthApi(request, env);
  if (healthResponse) return healthResponse;

  const departmentExportsResponse = await handleDepartmentExportsApi(request, env);
  if (departmentExportsResponse) return departmentExportsResponse;

  const cuttingResponse = await handleCuttingApi(request, env);
  if (cuttingResponse) return cuttingResponse;

  const articlesResponse = await handleArticlesApi(request, env);
  if (articlesResponse) return articlesResponse;

  const contractorsResponse = await handleContractorsApi(request, env);
  if (contractorsResponse) return contractorsResponse;

  const stitchingResponse = await handleStitchingApi(request, env);
  if (stitchingResponse) return stitchingResponse;

  const checkingResponse = await handleCheckingApi(request, env);
  if (checkingResponse) return checkingResponse;

  const packingResponse = await handlePackingApi(request, env);
  if (packingResponse) return packingResponse;

  return null;
}
