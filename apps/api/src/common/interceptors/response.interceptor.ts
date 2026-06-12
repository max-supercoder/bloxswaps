import {
  CallHandler,
  ExecutionContext,
  HttpException,
  Injectable,
  NestInterceptor,
} from "@nestjs/common";
import { Observable } from "rxjs";
import { catchError, map } from "rxjs/operators";

@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    // Wrap successful responses in a 'data' property, with a 'success' property as true
    return next.handle().pipe(
      map((data) => {
        // If the response is successful, wrap it in the desired format
        if (!data || (data && typeof data === "object")) {
          // Modify the response to include success and data fields
          return {
            success: true,
            data: data,
          };
        }
        return data; // If the data is not an object, return it as is (this case can be adjusted based on your needs)
      }),
      catchError((error) => {
        // Handle errors and add success: false in the response
        if (error instanceof HttpException) {
          const response = context.switchToHttp().getResponse();
          const errorResponse = error.getResponse();

          const formattedErrorResponse =
            errorResponse && typeof errorResponse === "object"
              ? errorResponse
              : { message: error.message };

          response.status(error.getStatus()).json({
            success: false, // Add the 'success' false field
            ...formattedErrorResponse,
          });
        }
        throw error; // Rethrow the error for Nest to handle it
      }),
    );
  }
}
