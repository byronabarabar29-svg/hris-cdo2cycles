import { Application, APPLICATION_STATUSES } from '../models/Application.js'
import { cleanString, escapeRegex } from '../utils/input.js'

const DEFAULT_LIMIT = 25
const MAX_LIMIT = 100

/** Clamp a query value to a positive integer, falling back when absent or invalid. */
function positiveInt(value, fallback) {
  const parsed = Number.parseInt(cleanString(value, 12), 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

/**
 * Who moved an application to another status, grouped by applicant, with the
 * most recently active applicants first.
 *
 * Reads the timeline embedded on each application instead of a separate
 * collection, so every staff change already recorded (proceed, reject, opening
 * an application) appears here without a migration. Entries without a staff
 * member — the initial "Application received." row — are left out.
 *
 * One page holds whole applicants, not individual changes: an applicant's
 * changes are never split across pages. Filters still apply per change, so an
 * applicant only appears while they have a change that matches.
 */
export async function listStatusLogs(req, res) {
  // Cap the page too: $skip grows with the page number, so a huge value would
  // make the database scan an unbounded number of entries.
  const page = Math.min(10_000, positiveInt(req.query.page, 1))
  const limit = Math.min(MAX_LIMIT, positiveInt(req.query.limit, DEFAULT_LIMIT))
  const status = cleanString(req.query.status, 40)
  const search = cleanString(req.query.q, 120)

  const match = { 'entries.by': { $type: 'objectId' } }
  if (APPLICATION_STATUSES.includes(status)) match['entries.status'] = status
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i')
    match.$or = [
      { firstName: pattern },
      { lastName: pattern },
      { position: pattern },
      { 'entries.byName': pattern },
      { 'actor.firstName': pattern },
      { 'actor.lastName': pattern },
    ]
  }

  // Keep the status before each entry so the page can show "In review -> Interview".
  const [result] = await Application.aggregate([
    {
      $project: {
        firstName: 1,
        lastName: 1,
        position: 1,
        entries: {
          $map: {
            input: { $range: [0, { $size: '$timeline' }] },
            as: 'index',
            in: {
              // Pull the whole entry, not '$timeline.by': on an array of
              // subdocuments that path flattens into a shorter list and shifts
              // each entry's values onto its neighbour.
              $let: {
                vars: { entry: { $arrayElemAt: ['$timeline', '$$index'] } },
                in: {
                  _id: '$$entry._id',
                  status: '$$entry.status',
                  note: '$$entry.note',
                  at: '$$entry.at',
                  by: '$$entry.by',
                  byName: '$$entry.byName',
                  previousStatus: {
                    $cond: [
                      { $gt: ['$$index', 0] },
                      {
                        $arrayElemAt: [
                          '$timeline',
                          { $subtract: ['$$index', 1] },
                        ],
                      },
                      null,
                    ],
                  },
                },
              },
            },
          },
        },
      },
    },
    { $unwind: '$entries' },
    {
      $lookup: {
        from: 'admins',
        localField: 'entries.by',
        foreignField: '_id',
        as: 'actor',
      },
    },
    { $addFields: { actor: { $arrayElemAt: ['$actor', 0] } } },
    { $match: match },
    // Sort inside each applicant first so the newest change ends up first in
    // the group, then let the group carry the applicant's latest change time.
    { $sort: { 'entries.at': -1, 'entries._id': -1 } },
    {
      $group: {
        _id: '$_id',
        firstName: { $first: '$firstName' },
        lastName: { $first: '$lastName' },
        position: { $first: '$position' },
        latestAt: { $first: '$entries.at' },
        changeCount: { $sum: 1 },
        changes: {
          $push: {
            id: '$entries._id',
            at: '$entries.at',
            status: '$entries.status',
            previousStatus: '$entries.previousStatus.status',
            note: '$entries.note',
            actor: {
              id: '$entries.by',
              // Snapshot first: the name as it was when the change was made.
              name: {
                $let: {
                  vars: { snapshot: { $ifNull: ['$entries.byName', ''] } },
                  in: {
                    $cond: [
                      { $gt: [{ $strLenCP: '$$snapshot' }, 0] },
                      '$$snapshot',
                      {
                        $trim: {
                          input: {
                            $concat: [
                              { $ifNull: ['$actor.firstName', ''] },
                              ' ',
                              { $ifNull: ['$actor.lastName', ''] },
                            ],
                          },
                        },
                      },
                    ],
                  },
                },
              },
            },
          },
        },
      },
    },
    { $sort: { latestAt: -1, _id: -1 } },
    {
      $facet: {
        items: [
          { $skip: (page - 1) * limit },
          { $limit: limit },
          {
            $project: {
              _id: 0,
              application: {
                id: '$_id',
                name: {
                  $trim: {
                    input: {
                      $concat: [
                        { $ifNull: ['$firstName', ''] },
                        ' ',
                        { $ifNull: ['$lastName', ''] },
                      ],
                    },
                  },
                },
                position: '$position',
              },
              changeCount: 1,
              changes: 1,
            },
          },
        ],
        // Applicants on this page set, not individual changes.
        total: [{ $count: 'count' }],
        totalChanges: [{ $group: { _id: null, count: { $sum: '$changeCount' } } }],
      },
    },
  ])

  const items = result?.items || []
  const total = result?.total?.[0]?.count || 0
  const totalChanges = result?.totalChanges?.[0]?.count || 0

  res.json({
    items,
    total,
    totalChanges,
    page,
    limit,
    pages: Math.max(1, Math.ceil(total / limit)),
  })
}
