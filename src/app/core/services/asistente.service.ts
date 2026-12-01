import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ConversacionDetalle,
  ConversacionResumen,
  EnviarMensajeRequest,
  EnviarMensajeResponse,
  PreguntaSugerida,
  UsoAsistente
} from '../types/asistente.types';

/**
 * Asistente conversacional (RF-18 a RF-22). Contrato: docs/api/asistente.md. Sin streaming: cada
 * mensaje es una petición normal. Enviar exige el consentimiento (403 CONSENTIMIENTO_REQUERIDO, que
 * atiende el consentimientoIaInterceptor); leer el historial, las sugerencias y el uso, no.
 */
@Injectable({ providedIn: 'root' })
export class AsistenteService {
  private readonly url = environment.api_url + environment.api_asistente;

  constructor(private http: HttpClient) {}

  enviarMensaje(cuerpo: EnviarMensajeRequest): Observable<EnviarMensajeResponse> {
    return this.http.post<EnviarMensajeResponse>(`${this.url}/mensajes`, cuerpo);
  }

  /** Las 50 más recientes (RF-20) */
  conversaciones(): Observable<ConversacionResumen[]> {
    return this.http.get<ConversacionResumen[]>(`${this.url}/conversaciones`);
  }

  mensajes(idConversacion: number): Observable<ConversacionDetalle> {
    return this.http.get<ConversacionDetalle>(`${this.url}/conversaciones/${idConversacion}/mensajes`);
  }

  preguntasSugeridas(): Observable<PreguntaSugerida[]> {
    return this.http.get<PreguntaSugerida[]>(`${this.url}/preguntas-sugeridas`);
  }

  uso(): Observable<UsoAsistente> {
    return this.http.get<UsoAsistente>(`${this.url}/uso`);
  }
}
