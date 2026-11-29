// Lighthouse 12 removed its PWA category and the installable-manifest audit. This config restores that audit:
// it asks Chrome, as the old audit did, why the page cannot be installed.

interface InstallabilityError {
  errorId: string;
  errorArguments: { name: string; value: string }[];
}

interface GatherContext {
  driver: {
    defaultSession: {
      sendCommand: (method: "Page.getInstallabilityErrors") => Promise<{ installabilityErrors: InstallabilityError[] }>;
    };
  };
}

const nothingToInstrument = (): Promise<void> => Promise.resolve();

const installabilityErrors = {
  meta: { supportedModes: ["navigation"] },
  startInstrumentation: nothingToInstrument,
  startSensitiveInstrumentation: nothingToInstrument,
  stopSensitiveInstrumentation: nothingToInstrument,
  stopInstrumentation: nothingToInstrument,
  getArtifact: async ({ driver }: GatherContext): Promise<InstallabilityError[]> =>
    (await driver.defaultSession.sendCommand("Page.getInstallabilityErrors")).installabilityErrors,
};

function explain({ errorId, errorArguments }: InstallabilityError): string {
  const details = errorArguments.map(({ name, value }) => `${name}=${value}`).join(", ");
  return details === "" ? errorId : `${errorId} (${details})`;
}

const installableManifest = {
  meta: {
    id: "installable-manifest",
    title: "Web app manifest and service worker meet the installability requirements",
    failureTitle: "Web app manifest or service worker do not meet the installability requirements",
    description: "Chrome offers to install the app only when it reports no installability errors.",
    requiredArtifacts: ["InstallabilityErrors"],
  },
  audit: ({ InstallabilityErrors: errors }: { InstallabilityErrors: InstallabilityError[] }) => ({
    score: errors.length === 0 ? 1 : 0,
    displayValue: errors.map((error) => explain(error)).join("; "),
  }),
};

export default {
  artifacts: [{ id: "InstallabilityErrors", gatherer: { instance: installabilityErrors } }],
  audits: [{ implementation: installableManifest }],
  categories: {
    installability: {
      title: "Installability",
      auditRefs: [{ id: "installable-manifest", weight: 1 }],
    },
  },
};
