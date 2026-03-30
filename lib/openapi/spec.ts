export const implementedApiPaths = ['/api/health', '/api/example'] as const;

export const openApiSpec = {
  openapi: '3.1.0',
  info: {
    title: 'Campus Study Spot Finder API',
    version: '1.0.0',
    description:
      'Hand-authored OpenAPI contract for the currently implemented Next.js route handlers. Responses follow the shared ApiResponse/ApiError patterns where applicable.',
  },
  servers: [
    {
      url: '/',
      description: 'Current deployment origin',
    },
  ],
  tags: [
    {
      name: 'Health',
      description: 'Operational status endpoint for uptime checks and deployment verification.',
    },
    {
      name: 'Example Items',
      description:
        'Authenticated demo endpoints showing the project API contract patterns for list and create flows.',
    },
  ],
  components: {
    schemas: {
      HealthCheckResponse: {
        type: 'object',
        additionalProperties: false,
        required: ['status', 'timestamp', 'environment'],
        properties: {
          status: {
            type: 'string',
            enum: ['ok'],
          },
          timestamp: {
            type: 'string',
            format: 'date-time',
          },
          environment: {
            type: 'string',
          },
        },
      },
      HealthCheckError: {
        type: 'object',
        additionalProperties: false,
        required: ['status', 'message'],
        properties: {
          status: {
            type: 'string',
            enum: ['error'],
          },
          message: {
            type: 'string',
          },
        },
      },
      ExampleItem: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'title', 'description', 'createdAt'],
        properties: {
          id: {
            type: 'string',
            format: 'uuid',
          },
          title: {
            type: 'string',
          },
          description: {
            type: 'string',
          },
          createdAt: {
            type: 'string',
            format: 'date-time',
          },
        },
      },
      ExampleItemsResponse: {
        type: 'object',
        additionalProperties: false,
        required: ['data', 'message'],
        properties: {
          data: {
            type: 'array',
            items: {
              $ref: '#/components/schemas/ExampleItem',
            },
          },
          message: {
            type: 'string',
          },
        },
      },
      ExampleItemResponse: {
        type: 'object',
        additionalProperties: false,
        required: ['data', 'message'],
        properties: {
          data: {
            $ref: '#/components/schemas/ExampleItem',
          },
          message: {
            type: 'string',
          },
        },
      },
      CreateExampleItemRequest: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'description'],
        properties: {
          title: {
            type: 'string',
            minLength: 1,
          },
          description: {
            type: 'string',
            minLength: 1,
          },
        },
      },
      ApiError: {
        type: 'object',
        additionalProperties: false,
        required: ['error', 'message', 'statusCode'],
        properties: {
          error: {
            type: 'string',
          },
          message: {
            type: 'string',
          },
          statusCode: {
            type: 'integer',
          },
          fieldErrors: {
            type: 'object',
            additionalProperties: {
              type: 'array',
              items: {
                type: 'string',
              },
            },
          },
        },
      },
      ValidationError: {
        allOf: [
          {
            $ref: '#/components/schemas/ApiError',
          },
          {
            type: 'object',
            required: ['fieldErrors'],
          },
        ],
      },
    },
  },
  paths: {
    '/api/health': {
      get: {
        tags: ['Health'],
        summary: 'Get application health status',
        description:
          'Returns a simple operational payload used for smoke checks, uptime monitoring, and deployment verification.',
        responses: {
          '200': {
            description: 'Application is healthy.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/HealthCheckResponse',
                },
                example: {
                  status: 'ok',
                  timestamp: '2026-03-26T12:00:00.000Z',
                  environment: 'development',
                },
              },
            },
          },
          '500': {
            description: 'Health check failed unexpectedly.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/HealthCheckError',
                },
                example: {
                  status: 'error',
                  message: 'Health check failed',
                },
              },
            },
          },
        },
      },
    },
    '/api/example': {
      get: {
        tags: ['Example Items'],
        summary: 'List example items',
        description: "Returns the authenticated user's example items ordered by newest first.",
        responses: {
          '200': {
            description: 'Example items retrieved successfully.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ExampleItemsResponse',
                },
                example: {
                  data: [
                    {
                      id: '11111111-1111-1111-1111-111111111111',
                      title: 'Quiet Library Pod',
                      description: 'Silent zone near the window',
                      createdAt: '2026-03-26T12:00:00.000Z',
                    },
                  ],
                  message: 'Items retrieved successfully',
                },
              },
            },
          },
          '401': {
            description: 'The caller is not authenticated.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
                example: {
                  error: 'Unauthorized',
                  message: 'You must be signed in to view items',
                  statusCode: 401,
                },
              },
            },
          },
          '500': {
            description: 'Unexpected server error while fetching items.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
                example: {
                  error: 'Internal Server Error',
                  message: 'Failed to fetch items',
                  statusCode: 500,
                },
              },
            },
          },
        },
      },
      post: {
        tags: ['Example Items'],
        summary: 'Create an example item',
        description:
          'Creates an example item for the authenticated user. Request bodies are validated with Zod before insertion.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/CreateExampleItemRequest',
              },
              example: {
                title: 'Engineering Building Nook',
                description: 'Power outlets and quiet after 2PM',
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'Item created successfully.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ExampleItemResponse',
                },
                example: {
                  data: {
                    id: '11111111-1111-1111-1111-111111111111',
                    title: 'Quiet Library Pod',
                    description: 'Silent zone near the window',
                    createdAt: '2026-03-26T12:00:00.000Z',
                  },
                  message: 'Item created successfully',
                },
              },
            },
          },
          '400': {
            description: 'Invalid JSON or validation failure.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ValidationError',
                },
                examples: {
                  invalidJson: {
                    summary: 'Body is not valid JSON',
                    value: {
                      error: 'Bad Request',
                      message: 'Request body must be valid JSON',
                      statusCode: 400,
                      fieldErrors: {},
                    },
                  },
                  validationFailure: {
                    summary: 'Title and description validation errors',
                    value: {
                      error: 'Bad Request',
                      message: 'Validation failed',
                      statusCode: 400,
                      fieldErrors: {
                        title: ['Title is required'],
                        description: ['Description is required'],
                      },
                    },
                  },
                },
              },
            },
          },
          '401': {
            description: 'The caller is not authenticated.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
                example: {
                  error: 'Unauthorized',
                  message: 'You must be signed in to create an item',
                  statusCode: 401,
                },
              },
            },
          },
          '403': {
            description: 'RLS denied the insert.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
                example: {
                  error: 'Forbidden',
                  message: 'You do not have permission to create this item',
                  statusCode: 403,
                },
              },
            },
          },
          '500': {
            description: 'Unexpected server error while creating the item.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
                example: {
                  error: 'Internal Server Error',
                  message: 'Failed to create item',
                  statusCode: 500,
                },
              },
            },
          },
        },
      },
    },
  },
} as const;
