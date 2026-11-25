import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/**
 * Política de contraseña nueva (RF-36), la misma que aplica el backend en PoliticaContrasena:
 * al menos 8 caracteres, al menos una letra, al menos un número y como máximo 72 bytes en UTF-8
 * (límite de BCrypt). La validación del cliente es orientativa: el backend decide.
 */
export const CONTRASENA_LONGITUD_MINIMA = 8;
export const CONTRASENA_BYTES_MAXIMOS = 72;

export interface EstadoPoliticaContrasena {
    /** Al menos 8 caracteres (contados como puntos de código, igual que el backend) */
    longitudMinima: boolean;
    /** Al menos una letra (cualquier alfabeto) */
    letra: boolean;
    /** Al menos un dígito */
    numero: boolean;
    /** Como máximo 72 bytes en UTF-8: tildes y ñ ocupan 2, los emojis 4 */
    longitudMaxima: boolean;
}

const LETRA = /\p{L}/u;
const NUMERO = /\p{Nd}/u;

export function evaluarContrasena(valor: string | null | undefined): EstadoPoliticaContrasena {
    const texto = valor ?? '';
    return {
        longitudMinima: Array.from(texto).length >= CONTRASENA_LONGITUD_MINIMA,
        letra: LETRA.test(texto),
        numero: NUMERO.test(texto),
        longitudMaxima: new TextEncoder().encode(texto).length <= CONTRASENA_BYTES_MAXIMOS,
    };
}

/**
 * Errores: `contrasenaDebil` (falta longitud, letra o número) o `contrasenaLarga` (más de 72 bytes).
 * El vacío lo resuelve `Validators.required`.
 */
export function politicaContrasenaValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
        const valor = control.value;
        if (typeof valor !== 'string' || valor.length === 0) {
            return null;
        }
        const estado = evaluarContrasena(valor);
        if (!estado.longitudMinima || !estado.letra || !estado.numero) {
            return { contrasenaDebil: true };
        }
        if (!estado.longitudMaxima) {
            return { contrasenaLarga: true };
        }
        return null;
    };
}
