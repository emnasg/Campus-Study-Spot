export const implementedApiPaths = [
  '/api/health',
  '/api/example',
  '/api/spots/{id}',
  '/api/tickets/bundles',
  '/api/tickets/balances',
  '/api/tickets/purchases',
  '/api/bookings/{id}/extensions',
] as const;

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
    {
      name: 'Spots',
      description:
        'Study spot discovery and detail endpoints for students to browse and view booking-relevant information.',
    },
    {
      name: 'Tickets',
      description:
        'Ticket bundle discovery, balance management, and purchase endpoints for managing extension tickets.',
    },
    {
      name: 'Bookings',
      description: 'Booking extension endpoints for extending active sessions using tickets.',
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
      Spot: {
        type: 'object',
        additionalProperties: false,
        required: [
          'id',
          'adminOwnerId',
          'title',
          'location',
          'capacity',
          'spotType',
          'experienceFeatures',
          'restrictions',
          'extensionAllowed',
          'extensionTicketCost',
          'openFrom',
          'openUntil',
          'status',
          'createdAt',
          'updatedAt',
        ],
        properties: {
          id: {
            type: 'string',
            format: 'uuid',
          },
          adminOwnerId: {
            type: 'string',
            format: 'uuid',
          },
          title: {
            type: 'string',
          },
          location: {
            type: 'string',
          },
          capacity: {
            type: 'integer',
            minimum: 1,
          },
          spotType: {
            type: 'string',
            enum: ['standard', 'premium'],
          },
          experienceFeatures: {
            type: 'array',
            items: {
              type: 'string',
            },
          },
          restrictions: {
            type: 'array',
            items: {
              type: 'string',
            },
          },
          extensionAllowed: {
            type: 'boolean',
          },
          extensionTicketCost: {
            type: 'number',
            minimum: 0,
          },
          openFrom: {
            type: 'string',
            format: 'time',
          },
          openUntil: {
            type: 'string',
            format: 'time',
          },
          status: {
            type: 'string',
            enum: ['available', 'pending_approval', 'reserved', 'in_use', 'maintenance'],
          },
          createdAt: {
            type: 'string',
            format: 'date-time',
          },
          updatedAt: {
            type: 'string',
            format: 'date-time',
          },
        },
      },
      SpotDetailResponse: {
        type: 'object',
        additionalProperties: false,
        required: ['data', 'message'],
        properties: {
          data: {
            $ref: '#/components/schemas/Spot',
          },
          message: {
            type: 'string',
          },
        },
      },
      TicketBundle: {
        type: 'object',
        additionalProperties: false,
        required: [
          'id',
          'bundleName',
          'ticketsInBundle',
          'platformPriceCents',
          'isActive',
          'createdAt',
          'updatedAt',
        ],
        properties: {
          id: {
            type: 'string',
            format: 'uuid',
          },
          bundleName: {
            type: 'string',
          },
          ticketsInBundle: {
            type: 'integer',
            minimum: 1,
          },
          platformPriceCents: {
            type: 'integer',
            minimum: 0,
          },
          isActive: {
            type: 'boolean',
          },
          createdAt: {
            type: 'string',
            format: 'date-time',
          },
          updatedAt: {
            type: 'string',
            format: 'date-time',
          },
        },
      },
      StudentTicketBalance: {
        type: 'object',
        additionalProperties: false,
        required: ['studentId', 'ticketsRemaining', 'createdAt', 'updatedAt'],
        properties: {
          studentId: {
            type: 'string',
            format: 'uuid',
          },
          ticketsRemaining: {
            type: 'integer',
            minimum: 0,
          },
          createdAt: {
            type: 'string',
            format: 'date-time',
          },
          updatedAt: {
            type: 'string',
            format: 'date-time',
          },
        },
      },
      PurchaseTicketsRequest: {
        type: 'object',
        additionalProperties: false,
        required: ['bundleId'],
        properties: {
          bundleId: {
            type: 'string',
            format: 'uuid',
          },
        },
      },
      ExtendBookingRequest: {
        type: 'object',
        additionalProperties: false,
        required: ['newEndTime'],
        properties: {
          newEndTime: {
            type: 'string',
            format: 'date-time',
          },
        },
      },
      Booking: {
        type: 'object',
        additionalProperties: false,
        required: [
          'id',
          'spotId',
          'studentId',
          'bookingType',
          'captainId',
          'approvedMembersCount',
          'approvalDeadline',
          'startTime',
          'endTime',
          'wasExtended',
          'ticketsUsed',
          'status',
          'createdAt',
          'updatedAt',
        ],
        properties: {
          id: {
            type: 'string',
            format: 'uuid',
          },
          spotId: {
            type: 'string',
            format: 'uuid',
          },
          studentId: {
            type: 'string',
            format: 'uuid',
          },
          bookingType: {
            type: 'string',
            enum: ['solo', 'group'],
          },
          captainId: {
            type: ['string', 'null'],
            format: 'uuid',
          },
          approvedMembersCount: {
            type: 'integer',
            minimum: 0,
          },
          approvalDeadline: {
            type: ['string', 'null'],
            format: 'date-time',
          },
          startTime: {
            type: 'string',
            format: 'date-time',
          },
          endTime: {
            type: 'string',
            format: 'date-time',
          },
          wasExtended: {
            type: 'boolean',
          },
          ticketsUsed: {
            type: 'integer',
            minimum: 0,
          },
          status: {
            type: 'string',
            enum: ['pending_approval', 'reserved', 'in_use', 'completed', 'canceled', 'expired'],
          },
          createdAt: {
            type: 'string',
            format: 'date-time',
          },
          updatedAt: {
            type: 'string',
            format: 'date-time',
          },
        },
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
    '/api/spots/{id}': {
      get: {
        tags: ['Spots'],
        summary: 'Get spot detail by ID',
        description:
          'Returns detailed information for a single study spot including booking availability context.',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: {
              type: 'string',
              format: 'uuid',
            },
            description: 'The UUID of the spot',
          },
        ],
        responses: {
          '200': {
            description: 'Spot retrieved successfully.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/SpotDetailResponse',
                },
                example: {
                  data: {
                    id: '11111111-1111-1111-1111-111111111111',
                    adminOwnerId: '22222222-2222-2222-2222-222222222222',
                    title: 'Library Quiet Pod',
                    location: 'Level 2, East Wing',
                    capacity: 4,
                    spotType: 'standard',
                    experienceFeatures: [],
                    restrictions: ['No food'],
                    extensionAllowed: true,
                    extensionTicketCost: 2,
                    openFrom: '08:00:00',
                    openUntil: '22:00:00',
                    status: 'available',
                    createdAt: '2026-03-26T12:00:00.000Z',
                    updatedAt: '2026-03-26T12:00:00.000Z',
                  },
                  message: 'Spot retrieved successfully',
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
                  message: 'You must be signed in to view spot details',
                  statusCode: 401,
                },
              },
            },
          },
          '403': {
            description: 'RLS policy denies access to this spot.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
                example: {
                  error: 'Forbidden',
                  message: 'Spot access blocked by policy',
                  statusCode: 403,
                },
              },
            },
          },
          '404': {
            description: 'Spot not found.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
                example: {
                  error: 'Not Found',
                  message: 'Spot not found',
                  statusCode: 404,
                },
              },
            },
          },
          '500': {
            description: 'Unexpected server error while fetching the spot.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
                example: {
                  error: 'Internal Server Error',
                  message: 'Failed to retrieve spot',
                  statusCode: 500,
                },
              },
            },
          },
        },
      },
    },
    '/api/tickets/purchases': {
      post: {
        tags: ['Tickets'],
        summary: 'Purchase a ticket bundle',
        description:
          "Purchases a ticket bundle and adds tickets to the student's balance. Assumes payment has been processed successfully.",
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/PurchaseTicketsRequest',
              },
              example: {
                bundleId: '55555555-5555-5555-5555-555555555555',
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Ticket purchase successful.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    data: {
                      $ref: '#/components/schemas/StudentTicketBalance',
                    },
                    message: {
                      type: 'string',
                    },
                  },
                },
                example: {
                  data: {
                    studentId: 'user-1',
                    ticketsRemaining: 15,
                    createdAt: '2026-03-26T12:00:00.000Z',
                    updatedAt: '2026-03-26T12:00:00.000Z',
                  },
                  message: 'Ticket purchase successful',
                },
              },
            },
          },
          '400': {
            description: 'Invalid request or bundle validation failed.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
                examples: {
                  invalidBundle: {
                    summary: 'Bundle not found or inactive',
                    value: {
                      error: 'Bad Request',
                      message: 'This ticket bundle is no longer available for purchase',
                      statusCode: 400,
                    },
                  },
                  validationError: {
                    summary: 'Invalid UUID format',
                    value: {
                      error: 'Validation Error',
                      message: 'Invalid purchase request',
                      statusCode: 400,
                      fieldErrors: {
                        bundleId: ['bundleId must be a valid UUID'],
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
                  message: 'You must be signed in to purchase tickets',
                  statusCode: 401,
                },
              },
            },
          },
          '404': {
            description: 'Ticket bundle not found.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
                example: {
                  error: 'Not Found',
                  message: 'Ticket bundle not found',
                  statusCode: 404,
                },
              },
            },
          },
          '500': {
            description: 'Unexpected server error while processing purchase.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
                example: {
                  error: 'Internal Server Error',
                  message: 'Failed to process ticket purchase',
                  statusCode: 500,
                },
              },
            },
          },
        },
      },
    },
    '/api/bookings/{id}/extensions': {
      post: {
        tags: ['Bookings'],
        summary: 'Extend a booking using tickets',
        description:
          "Extends an active booking by a specified duration using the student's ticket balance. The spot must allow extensions and the student must have sufficient tickets.",
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: {
              type: 'string',
              format: 'uuid',
            },
            description: 'The UUID of the booking to extend',
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/ExtendBookingRequest',
              },
              example: {
                newEndTime: '2026-04-07T13:00:00Z',
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Booking extended successfully.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    data: {
                      $ref: '#/components/schemas/Booking',
                    },
                    message: {
                      type: 'string',
                    },
                  },
                },
                example: {
                  data: {
                    id: '77777777-7777-7777-7777-777777777777',
                    spotId: '88888888-8888-8888-8888-888888888888',
                    studentId: 'user-1',
                    bookingType: 'solo',
                    captainId: null,
                    approvedMembersCount: 0,
                    approvalDeadline: null,
                    startTime: '2026-04-07T09:00:00Z',
                    endTime: '2026-04-07T13:00:00Z',
                    wasExtended: true,
                    ticketsUsed: 2,
                    status: 'in_use',
                    createdAt: '2026-04-07T08:00:00.000Z',
                    updatedAt: '2026-04-07T11:30:00.000Z',
                  },
                  message: 'Booking extended successfully',
                },
              },
            },
          },
          '400': {
            description: 'Invalid request or booking validation failed.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
                examples: {
                  insufficientTickets: {
                    summary: 'Not enough tickets to extend',
                    value: {
                      error: 'Bad Request',
                      message: 'Insufficient ticket balance. Required: 2, Available: 1',
                      statusCode: 400,
                    },
                  },
                  noExtensions: {
                    summary: 'Spot does not allow extensions',
                    value: {
                      error: 'Bad Request',
                      message: 'This spot does not allow extensions',
                      statusCode: 400,
                    },
                  },
                  invalidTime: {
                    summary: 'New end time must be after current end time',
                    value: {
                      error: 'Bad Request',
                      message: 'New end time must be after the current booking end time',
                      statusCode: 400,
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
                  message: 'You must be signed in to extend a booking',
                  statusCode: 401,
                },
              },
            },
          },
          '403': {
            description: 'The caller does not own the booking or RLS policy denies access.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
                examples: {
                  notOwner: {
                    summary: 'Booking belongs to another user',
                    value: {
                      error: 'Forbidden',
                      message: 'You can only extend your own bookings',
                      statusCode: 403,
                    },
                  },
                  policyDenied: {
                    summary: 'RLS policy blocks access',
                    value: {
                      error: 'Forbidden',
                      message: 'Booking access blocked by policy',
                      statusCode: 403,
                    },
                  },
                },
              },
            },
          },
          '404': {
            description: 'Booking not found.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
                example: {
                  error: 'Not Found',
                  message: 'Booking not found',
                  statusCode: 404,
                },
              },
            },
          },
          '500': {
            description: 'Unexpected server error while extending the booking.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
                example: {
                  error: 'Internal Server Error',
                  message: 'Failed to extend booking',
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
