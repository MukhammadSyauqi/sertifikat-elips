import { BranchProfile } from "@/types/certificate";

export const DEFAULT_BRANCHES: BranchProfile[] = [
  {
    code: "SDA",
    name: "Elips Academy Sidoarjo",
    cityLabel: "Sidoarjo",
    logoPemdaUrl: "/assets/logo-sda.png",
    skPendidikanLines: [
      "SK DINAS PENDIDIKAN",
      "421.9/194/438.5.1/2021",
      "NPSN K9997165",
    ],
    skDisnakerLines: [
      "SK DINAS TENAGA KERJA",
      "400.7.22/4702/438.5.1/2024",
    ],
    signerName: "EKA WAHYUDI NGGOHELE",
    signerTitle: "PIMPINAN",
    signatureUrl: "/assets/signature.png",
  },
  {
    code: "SBY",
    name: "Elips Academy Surabaya",
    cityLabel: "Surabaya",
    logoPemdaUrl: "/assets/logo-sby.png",
    skPendidikanLines: [
      "SK DINAS PENDIDIKAN",
      "421.9/8514/436.7/.1/2019",
      "NPSN K9990141",
    ],
    skDisnakerLines: [
      "SK DINAS TENAGA KERJA",
      "563/57/436.5.10/2007",
    ],
    signerName: "EKA WAHYUDI NGGOHELE",
    signerTitle: "PIMPINAN",
    signatureUrl: "/assets/signature.png",
  },
];

export function getBranchProfile(
  branches: BranchProfile[],
  code: string
): BranchProfile {
  return (
    branches.find((b) => b.code.toUpperCase() === code.toUpperCase()) ??
    branches[0] ??
    DEFAULT_BRANCHES[0]
  );
}
