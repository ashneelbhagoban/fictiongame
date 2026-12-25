
export async function markUnpublishedIfStructural(tx, storyId) {
  await tx.story.update({
    where: { id: storyId },
    data: { published: false }
  });
}