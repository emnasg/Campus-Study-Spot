export const implementedApiPaths = [
  '/api/health',
  '/api/example',
  '/api/spots/{id}',
  '/api/spots/mine/summary',
  '/api/spots/{id}/history',
  '/api/bookings',
  '/api/bookings/{id}/members',
  '/api/bookings/{id}/members/{memberId}',
  '/api/ai/recommendations',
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
      name: 'AI',
      description:
        'Premium-only AI recommendation endpoints for suggesting best-fit study spots with deterministic busyness forecasts.',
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
          'createdBy',
          'updatedBy',
          'title',
          'location',
          'capacity',
          'spotType',
          'experienceFeatures',
          'restrictions',
          'allowedBookingMode',
          'defaultBookingHours',
          'maxBookingHours',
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
          createdBy: {
            type: 'string',
            format: 'uuid',
          },
          updatedBy: {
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
          allowedBookingMode: {
            type: 'string',
            enum: ['solo', 'group', 'both'],
          },
          defaultBookingHours: {
            type: 'integer',
            minimum: 1,
          },
          maxBookingHours: {
            type: 'integer',
            minimum: 1,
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
            enum: ['draft', 'available', 'pending_approval', 'reserved', 'in_use', 'maintenance'],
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
      SpotHistoryEntry: {
        type: 'object',
        additionalProperties: false,
        required: [
          'id',
          'bookingType',
          'status',
          'startTime',
          'endTime',
          'approvedMembersCount',
          'totalParticipants',
          'ticketsUsed',
          'wasExtended',
          'createdAt',
        ],
        properties: {
          id: { type: 'string', format: 'uuid' },
          bookingType: {
            type: 'string',
            enum: ['solo', 'group'],
          },
          status: {
            type: 'string',
            enum: ['pending_approval', 'reserved', 'in_use', 'completed', 'canceled', 'expired'],
          },
          startTime: { type: 'string', format: 'date-time' },
          endTime: { type: 'string', format: 'date-time' },
          approvedMembersCount: { type: 'integer', minimum: 0 },
          totalParticipants: { type: 'integer', minimum: 1 },
          ticketsUsed: { type: 'integer', minimum: 0 },
          wasExtended: { type: 'boolean' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      SpotHistorySummary: {
        type: 'object',
        additionalProperties: false,
        required: ['spotId', 'totalBookings', 'activeUsers', 'history'],
        properties: {
          spotId: { type: 'string', format: 'uuid' },
          totalBookings: { type: 'integer', minimum: 0 },
          activeUsers: { type: 'integer', minimum: 0 },
          history: {
            type: 'array',
            items: { $ref: '#/components/schemas/SpotHistoryEntry' },
          },
        },
      },
      SpotHistoryResponse: {
        type: 'object',
        additionalProperties: false,
        required: ['data', 'message'],
        properties: {
          data: { $ref: '#/components/schemas/SpotHistorySummary' },
          message: { type: 'string' },
        },
      },
      SpotMineSummaryItem: {
        type: 'object',
        additionalProperties: false,
        required: ['spot', 'mediaCount', 'totalBookings', 'activeUsers'],
        properties: {
          spot: { $ref: '#/components/schemas/Spot' },
          mediaCount: { type: 'integer', minimum: 0 },
          totalBookings: { type: 'integer', minimum: 0 },
          activeUsers: { type: 'integer', minimum: 0 },
        },
      },
      SpotMineSummaryResponse: {
        type: 'object',
        additionalProperties: false,
        required: ['data', 'message'],
        properties: {
          data: {
            type: 'array',
            items: { $ref: '#/components/schemas/SpotMineSummaryItem' },
          },
          message: { type: 'string' },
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
      AiRecommendationRequest: {
        type: 'object',
        additionalProperties: false,
        required: ['taskType', 'bookingType', 'durationMinutes', 'noisePreference'],
        properties: {
          taskType: {
            type: 'string',
            minLength: 1,
            maxLength: 80,
          },
          bookingType: {
            type: 'string',
            enum: ['solo', 'group'],
          },
          durationMinutes: {
            type: 'integer',
            minimum: 30,
            maximum: 360,
          },
          noisePreference: {
            type: 'string',
            enum: ['quiet', 'moderate', 'collaborative'],
          },
          preferredStartTime: {
            type: 'string',
            format: 'date-time',
          },
          requiredAmenities: {
            type: 'array',
            maxItems: 15,
            items: {
              type: 'string',
              minLength: 1,
              maxLength: 40,
            },
          },
          avoidRestrictions: {
            type: 'array',
            maxItems: 15,
            items: {
              type: 'string',
              minLength: 1,
              maxLength: 40,
            },
          },
          maxResults: {
            type: 'integer',
            minimum: 1,
            maximum: 5,
          },
        },
      },
      AiRecommendationWindow: {
        type: 'object',
        additionalProperties: false,
        required: [
          'start',
          'end',
          'predictedBusyScore',
          'likelyToBeBookedProbability',
          'confidence',
          'reason',
        ],
        properties: {
          start: { type: 'string' },
          end: { type: 'string' },
          predictedBusyScore: {
            type: 'integer',
            minimum: 0,
            maximum: 100,
          },
          likelyToBeBookedProbability: {
            type: 'number',
            minimum: 0,
            maximum: 1,
          },
          confidence: {
            type: 'number',
            minimum: 0,
            maximum: 1,
          },
          reason: { type: 'string' },
        },
      },
      AiRecommendationItem: {
        type: 'object',
        additionalProperties: false,
        required: [
          'spotId',
          'title',
          'location',
          'spotType',
          'status',
          'capacity',
          'score',
          'predictedBusyScore',
          'likelyToBeBookedProbability',
          'bestWindows',
          'matchedAmenities',
          'missingAmenities',
          'fitSummary',
          'reason',
        ],
        properties: {
          spotId: {
            type: 'string',
            format: 'uuid',
          },
          title: { type: 'string' },
          location: { type: 'string' },
          spotType: {
            type: 'string',
            enum: ['standard', 'premium'],
          },
          status: {
            type: 'string',
            enum: ['available', 'pending_approval', 'reserved', 'in_use', 'maintenance'],
          },
          capacity: { type: 'integer', minimum: 1 },
          score: { type: 'integer', minimum: 0, maximum: 100 },
          predictedBusyScore: {
            type: 'integer',
            minimum: 0,
            maximum: 100,
          },
          likelyToBeBookedProbability: {
            type: 'number',
            minimum: 0,
            maximum: 1,
          },
          bestWindows: {
            type: 'array',
            items: {
              $ref: '#/components/schemas/AiRecommendationWindow',
            },
          },
          matchedAmenities: {
            type: 'array',
            items: { type: 'string' },
          },
          missingAmenities: {
            type: 'array',
            items: { type: 'string' },
          },
          fitSummary: { type: 'string' },
          reason: { type: 'string' },
        },
      },
      AiRecommendationResponse: {
        type: 'object',
        additionalProperties: false,
        required: ['data', 'message'],
        properties: {
          data: {
            type: 'object',
            additionalProperties: false,
            required: ['generatedAt', 'aiProvider', 'model', 'assumptions', 'recommendations'],
            properties: {
              generatedAt: {
                type: 'string',
                format: 'date-time',
              },
              aiProvider: {
                type: 'string',
                enum: ['openrouter', 'mock'],
              },
              model: {
                type: ['string', 'null'],
              },
              assumptions: {
                type: 'object',
                additionalProperties: false,
                required: ['forecastModel', 'note'],
                properties: {
                  forecastModel: {
                    type: 'string',
                    enum: ['deterministic-mock-v1'],
                  },
                  note: {
                    type: 'string',
                  },
                },
              },
              recommendations: {
                type: 'array',
                items: {
                  $ref: '#/components/schemas/AiRecommendationItem',
                },
              },
            },
          },
          message: {
            type: 'string',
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
      BookingMember: {
        type: 'object',
        additionalProperties: false,
        required: ['bookingId', 'memberId', 'inviteStatus', 'approvedAt', 'createdAt'],
        properties: {
          bookingId: {
            type: 'string',
            format: 'uuid',
          },
          memberId: {
            type: 'string',
            format: 'uuid',
          },
          inviteStatus: {
            type: 'string',
            enum: ['pending', 'approved', 'declined'],
          },
          approvedAt: {
            type: ['string', 'null'],
            format: 'date-time',
          },
          createdAt: {
            type: 'string',
            format: 'date-time',
          },
        },
      },
      AddBookingMembersRequest: {
        type: 'object',
        additionalProperties: false,
        required: ['memberIds'],
        properties: {
          memberIds: {
            type: 'array',
            minItems: 1,
            items: {
              type: 'string',
              format: 'uuid',
            },
          },
        },
      },
      CreateBookingRequest: {
        type: 'object',
        additionalProperties: false,
        required: ['spotId', 'bookingType', 'startTime', 'endTime'],
        properties: {
          spotId: {
            type: 'string',
            format: 'uuid',
          },
          bookingType: {
            type: 'string',
            enum: ['solo', 'group'],
          },
          startTime: {
            type: 'string',
            format: 'date-time',
          },
          endTime: {
            type: 'string',
            format: 'date-time',
          },
        },
      },
      RespondToBookingInviteRequest: {
        type: 'object',
        additionalProperties: false,
        required: ['inviteStatus'],
        properties: {
          inviteStatus: {
            type: 'string',
            enum: ['approved', 'declined'],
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
                    allowedBookingMode: 'both',
                    defaultBookingHours: 1,
                    maxBookingHours: 2,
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
    '/api/spots/{id}/history': {
      get: {
        tags: ['Spots'],
        summary: 'Get booking history and counts for a posted spot',
        description:
          'Returns booking history entries for the admin-owned spot with aggregate counters for total bookings and currently active users.',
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
            description: 'Spot history retrieved successfully.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/SpotHistoryResponse',
                },
                example: {
                  data: {
                    spotId: '11111111-1111-1111-1111-111111111111',
                    totalBookings: 3,
                    activeUsers: 2,
                    history: [
                      {
                        id: '33333333-3333-3333-3333-333333333333',
                        bookingType: 'solo',
                        status: 'in_use',
                        startTime: '2026-04-08T13:00:00.000Z',
                        endTime: '2026-04-08T14:00:00.000Z',
                        approvedMembersCount: 0,
                        totalParticipants: 1,
                        ticketsUsed: 0,
                        wasExtended: false,
                        createdAt: '2026-04-08T12:45:00.000Z',
                      },
                    ],
                  },
                  message: 'Spot history retrieved successfully',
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
                  message: 'You must be signed in',
                  statusCode: 401,
                },
              },
            },
          },
          '403': {
            description: 'The caller is not admin-owned for this spot or is denied by policy.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
                example: {
                  error: 'Forbidden',
                  message: 'You do not own this spot',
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
            description: 'Unexpected server error while fetching spot history.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
                example: {
                  error: 'Internal Server Error',
                  message: 'Failed to retrieve spot history',
                  statusCode: 500,
                },
              },
            },
          },
        },
      },
    },
    '/api/spots/mine/summary': {
      get: {
        tags: ['Spots'],
        summary: 'Get summary for admin-owned spots',
        description:
          "Returns the authenticated admin's posted spots with media previews and aggregate booking counters in one response to avoid per-spot request fan-out.",
        responses: {
          '200': {
            description: 'Spot summaries retrieved successfully.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/SpotMineSummaryResponse',
                },
                example: {
                  data: [
                    {
                      spot: {
                        id: '11111111-1111-1111-1111-111111111111',
                        adminOwnerId: '22222222-2222-2222-2222-222222222222',
                        createdBy: '22222222-2222-2222-2222-222222222222',
                        updatedBy: '22222222-2222-2222-2222-222222222222',
                        title: 'Library Quiet Pod',
                        location: 'Level 2, East Wing',
                        capacity: 4,
                        spotType: 'standard',
                        experienceFeatures: [],
                        restrictions: ['No food'],
                        allowedBookingMode: 'both',
                        defaultBookingHours: 1,
                        maxBookingHours: 2,
                        extensionAllowed: true,
                        extensionTicketCost: 2,
                        openFrom: '08:00:00',
                        openUntil: '22:00:00',
                        status: 'available',
                        media: [],
                        createdAt: '2026-03-26T12:00:00.000Z',
                        updatedAt: '2026-03-26T12:00:00.000Z',
                      },
                      mediaCount: 0,
                      totalBookings: 3,
                      activeUsers: 1,
                    },
                  ],
                  message: 'Spot summaries retrieved successfully',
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
                  message: 'You must be signed in to view spot summaries',
                  statusCode: 401,
                },
              },
            },
          },
          '403': {
            description: 'The caller is not an admin user.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
                example: {
                  error: 'Forbidden',
                  message: 'Only admins can view their spot summaries',
                  statusCode: 403,
                },
              },
            },
          },
          '500': {
            description: 'Unexpected server error while fetching spot summaries.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
                example: {
                  error: 'Internal Server Error',
                  message: 'Failed to retrieve spot summaries',
                  statusCode: 500,
                },
              },
            },
          },
        },
      },
    },
    '/api/ai/recommendations': {
      post: {
        tags: ['AI'],
        summary: 'Generate premium AI spot recommendations',
        description:
          'Returns ranked spot recommendations for premium students with deterministic mock busyness windows and amenity-fit scoring. Includes per-user throttling and telemetry-backed fallback tracking.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/AiRecommendationRequest',
              },
              example: {
                taskType: 'exam prep',
                bookingType: 'solo',
                durationMinutes: 90,
                noisePreference: 'quiet',
                requiredAmenities: ['quiet', 'power outlets'],
                avoidRestrictions: ['loud zone'],
                maxResults: 3,
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Recommendations generated successfully.',
            headers: {
              'X-RateLimit-Limit': {
                description:
                  'Maximum number of AI requests allowed in the current rate-limit window.',
                schema: { type: 'string' },
              },
              'X-RateLimit-Remaining': {
                description: 'Remaining AI requests in the current rate-limit window.',
                schema: { type: 'string' },
              },
              'X-RateLimit-Reset': {
                description: 'Unix timestamp (seconds) when the current rate-limit window resets.',
                schema: { type: 'string' },
              },
            },
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/AiRecommendationResponse',
                },
                example: {
                  data: {
                    generatedAt: '2026-04-07T12:00:00.000Z',
                    aiProvider: 'mock',
                    model: null,
                    assumptions: {
                      forecastModel: 'deterministic-mock-v1',
                      note: 'Busyness and booking probability are deterministic mock estimates for project evaluation.',
                    },
                    recommendations: [
                      {
                        spotId: '11111111-1111-1111-1111-111111111111',
                        title: 'Library Quiet Pod',
                        location: 'Library Level 2',
                        spotType: 'standard',
                        status: 'available',
                        capacity: 2,
                        score: 87,
                        predictedBusyScore: 41,
                        likelyToBeBookedProbability: 0.41,
                        bestWindows: [
                          {
                            start: '13:00',
                            end: '14:00',
                            predictedBusyScore: 36,
                            likelyToBeBookedProbability: 0.36,
                            confidence: 0.64,
                            reason: 'Typically quieter between class blocks.',
                          },
                        ],
                        matchedAmenities: ['quiet', 'power outlets'],
                        missingAmenities: [],
                        fitSummary:
                          'Top amenity matches: quiet, power outlets. Likely booking probability is 41%.',
                        reason:
                          'Library Quiet Pod is a strong fit with score 87. Lower busyness is expected around 13:00.',
                      },
                    ],
                  },
                  message: 'AI recommendations generated successfully',
                },
              },
            },
          },
          '400': {
            description: 'Invalid request body or validation failure.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ValidationError',
                },
                example: {
                  error: 'Bad Request',
                  message: 'Validation failed',
                  statusCode: 400,
                  fieldErrors: {
                    taskType: ['Task type is required'],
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
                  message: 'You must be signed in to access AI recommendations',
                  statusCode: 401,
                },
              },
            },
          },
          '403': {
            description: 'The authenticated student is not on premium.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
                example: {
                  error: 'Forbidden',
                  message: 'Premium plan is required for AI recommendations',
                  statusCode: 403,
                },
              },
            },
          },
          '429': {
            description: 'Rate limit exceeded for the authenticated user.',
            headers: {
              'Retry-After': {
                description: 'Number of seconds to wait before retrying this endpoint.',
                schema: { type: 'string' },
              },
              'X-RateLimit-Limit': {
                description:
                  'Maximum number of AI requests allowed in the current rate-limit window.',
                schema: { type: 'string' },
              },
              'X-RateLimit-Remaining': {
                description:
                  'Remaining AI requests in the current rate-limit window (always 0 when limited).',
                schema: { type: 'string' },
              },
              'X-RateLimit-Reset': {
                description: 'Unix timestamp (seconds) when the current rate-limit window resets.',
                schema: { type: 'string' },
              },
            },
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
                example: {
                  error: 'Too Many Requests',
                  message: 'Rate limit exceeded for AI recommendations. Please try again shortly.',
                  statusCode: 429,
                },
              },
            },
          },
          '500': {
            description: 'Unexpected server error while generating recommendations.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
                example: {
                  error: 'Internal Server Error',
                  message: 'Failed to generate AI recommendations',
                  statusCode: 500,
                },
              },
            },
          },
        },
      },
    },
    '/api/tickets/bundles': {
      get: {
        tags: ['Tickets'],
        summary: 'List active ticket bundles',
        responses: {
          '200': {
            description: 'Ticket bundles retrieved successfully.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  additionalProperties: false,
                  required: ['data'],
                  properties: {
                    data: {
                      type: 'array',
                      items: {
                        $ref: '#/components/schemas/TicketBundle',
                      },
                    },
                    message: {
                      type: 'string',
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/tickets/balances': {
      get: {
        tags: ['Tickets'],
        summary: 'Get ticket balance for the authenticated student',
        responses: {
          '200': {
            description: 'Ticket balance retrieved successfully.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  additionalProperties: false,
                  required: ['data'],
                  properties: {
                    data: {
                      $ref: '#/components/schemas/StudentTicketBalance',
                    },
                    message: {
                      type: 'string',
                    },
                  },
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
    '/api/bookings': {
      get: {
        tags: ['Bookings'],
        summary: 'List bookings for the authenticated student',
        responses: {
          '200': {
            description: 'Bookings retrieved successfully.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  additionalProperties: false,
                  required: ['data'],
                  properties: {
                    data: {
                      type: 'array',
                      items: {
                        $ref: '#/components/schemas/Booking',
                      },
                    },
                    message: {
                      type: 'string',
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
              },
            },
          },
        },
      },
      post: {
        tags: ['Bookings'],
        summary: 'Create a booking',
        description:
          'Creates a solo or group booking. Group bookings start as pending_approval and finalize after at least one invited member approves.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/CreateBookingRequest',
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'Booking created successfully.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  additionalProperties: false,
                  required: ['data'],
                  properties: {
                    data: {
                      $ref: '#/components/schemas/Booking',
                    },
                    message: {
                      type: 'string',
                    },
                  },
                },
              },
            },
          },
          '400': {
            description: 'Validation failed.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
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
              },
            },
          },
        },
      },
    },
    '/api/bookings/{id}/members': {
      get: {
        tags: ['Bookings'],
        summary: 'List members invited to a group booking',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: {
              type: 'string',
              format: 'uuid',
            },
          },
        ],
        responses: {
          '200': {
            description: 'Booking members retrieved successfully.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  additionalProperties: false,
                  required: ['data'],
                  properties: {
                    data: {
                      type: 'array',
                      items: {
                        $ref: '#/components/schemas/BookingMember',
                      },
                    },
                    message: {
                      type: 'string',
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
              },
            },
          },
          '403': {
            description: 'The caller is not a participant in the booking.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
              },
            },
          },
        },
      },
      post: {
        tags: ['Bookings'],
        summary: 'Invite members to a pending group booking',
        description:
          'Captains can invite one or more members using user UUIDs. Group booking remains pending_approval until one member approves.',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: {
              type: 'string',
              format: 'uuid',
            },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/AddBookingMembersRequest',
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'Members invited successfully.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  additionalProperties: false,
                  required: ['data'],
                  properties: {
                    data: {
                      type: 'array',
                      items: {
                        $ref: '#/components/schemas/BookingMember',
                      },
                    },
                    message: {
                      type: 'string',
                    },
                  },
                },
              },
            },
          },
          '400': {
            description: 'Validation or booking state error.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
              },
            },
          },
          '403': {
            description: 'Only the captain or admin may invite members.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
              },
            },
          },
          '409': {
            description: 'One or more members are already invited.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
              },
            },
          },
        },
      },
    },
    '/api/bookings/{id}/members/{memberId}': {
      patch: {
        tags: ['Bookings'],
        summary: 'Respond to a booking invitation',
        description:
          'Invited members approve or decline a pending invitation. Group booking finalizes after the first approval.',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: {
              type: 'string',
              format: 'uuid',
            },
          },
          {
            name: 'memberId',
            in: 'path',
            required: true,
            schema: {
              type: 'string',
              format: 'uuid',
            },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/RespondToBookingInviteRequest',
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Invitation updated successfully.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  additionalProperties: false,
                  required: ['data'],
                  properties: {
                    data: {
                      $ref: '#/components/schemas/BookingMember',
                    },
                    message: {
                      type: 'string',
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
              },
            },
          },
          '403': {
            description: 'The caller is not allowed to respond for this member.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
              },
            },
          },
          '404': {
            description: 'Invitation not found.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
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
