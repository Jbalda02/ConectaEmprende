import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
    MensajeResponse,
    RestablecerContrasenaRequest,
    SolicitudRecuperacionRequest
} from '../types/recuperacion-contrasena.types';

/**
 * Recuperación de contraseña (RF-36). Ambos endpoints son públicos.
 * Contrato: docs/api/recuperacion-contrasena.md
 */
@Injectable({
    providedIn: 'root'
})
export class RecuperacionContrasenaService {

    private readonly apiUrl = environment.api_url + environment.api_auth;

    constructor(private _httpClient: HttpClient) { }

    /**
     * Pide el enlace de restablecimiento. Responde 200 con el mismo mensaje exista o no la cuenta.
     */
    solicitarEnlace(correo: string): Observable<MensajeResponse> {
        const body: SolicitudRecuperacionRequest = { correo };
        return this._httpClient.post<MensajeResponse>(`${this.apiUrl}/recuperar-contrasena`, body);
    }

    /**
     * Cambia la contraseña con el token del enlace del correo, tal cual llegó en la URL.
     * Errores 400 con `codigo`: TOKEN_INVALIDO, TOKEN_VENCIDO, TOKEN_USADO, CONTRASENA_DEBIL, DATOS_INVALIDOS.
     */
    restablecerContrasena(token: string, nuevaContrasena: string): Observable<MensajeResponse> {
        const body: RestablecerContrasenaRequest = { token, nuevaContrasena };
        return this._httpClient.post<MensajeResponse>(`${this.apiUrl}/restablecer-contrasena`, body);
    }
}
