import { CameraFlowParams } from './attendanceLauncher';

export type CameraFlowStep = 'face' | 'kondisi' | 'surat' | 'submitting';
export type CameraFacingMode = 'user' | 'environment';

export interface CameraStepDescriptor {
  key: Exclude<CameraFlowStep, 'submitting'>;
  number: number;
  label: string;
}

export function getCameraStepsForParams(params: CameraFlowParams): CameraStepDescriptor[] {
  if (params.location === 1) {
    return [{ key: 'face', number: 1, label: 'Foto Wajah' }];
  }
  if (params.method === 'LEMBUR') {
    return [
      { key: 'face', number: 1, label: 'Foto Wajah' },
      { key: 'kondisi', number: 2, label: 'Foto Lokasi' },
    ];
  }
  return [
    { key: 'face', number: 1, label: 'Foto Wajah' },
    { key: 'kondisi', number: 2, label: 'Foto Lokasi' },
    { key: 'surat', number: 3, label: 'Foto Surat' },
  ];
}

export function getDefaultFacingForStep(step: CameraFlowStep): CameraFacingMode {
  return step === 'face' ? 'user' : 'environment';
}

export function canSwitchCameraForStep(step: CameraFlowStep): boolean {
  return step === 'kondisi' || step === 'surat';
}

export function canUploadFileForStep(step: CameraFlowStep): boolean {
  return step === 'kondisi' || step === 'surat';
}

export function getNextStepAfterFace(params: CameraFlowParams): 'anomali-submit' | 'anomali-kondisi' | 'kondisi' | 'submit' {
  const isLateAnomaly = params.checkLate && params.isLate === 1;
  if (params.location === 1) {
    return isLateAnomaly ? 'anomali-submit' : 'submit';
  }
  return isLateAnomaly ? 'anomali-kondisi' : 'kondisi';
}

export function getNextStepAfterKondisi(params: CameraFlowParams): 'surat' | 'submit' {
  if (params.location === 0 && params.method === 'ABSEN') {
    return 'surat';
  }
  return 'submit';
}

export function getPreviousStep(current: CameraFlowStep): CameraFlowStep | 'exit' {
  if (current === 'surat') return 'kondisi';
  if (current === 'kondisi') return 'face';
  return 'exit';
}
