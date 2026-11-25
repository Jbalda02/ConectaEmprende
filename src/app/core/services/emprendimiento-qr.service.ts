import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import QRCode from 'qrcode';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class EmprendimientoQrService {
  constructor(private httpClient: HttpClient) {}

  obtenerToken(emprendimientoId: number): Observable<{ token: string }> {
    return this.httpClient.get<{ token: string }>(`${environment.api_url}/v1/qr/emprendimiento/${emprendimientoId}`);
  }

  resolverToken(token: string): Observable<{ idEmprendimiento: number }> {
    return this.httpClient.get<{ idEmprendimiento: number }>(`${environment.api_url}/v1/qr/${encodeURIComponent(token)}`);
  }

  regenerar(emprendimientoId: number): Observable<{ token: string }> {
    return this.httpClient.post<{ token: string }>(
      `${environment.api_url}/v1/qr/emprendimiento/${emprendimientoId}/regenerar`, {}
    );
  }

  obtenerEnlace(token: string): string {
    return new URL(`/valoracion/qr/${encodeURIComponent(token)}`, window.location.origin).toString();
  }

  generarImagen(token: string, width: number): Promise<string> {
    return QRCode.toDataURL(this.obtenerEnlace(token), {
      width,
      margin: 4,
      errorCorrectionLevel: 'M'
    });
  }
}
