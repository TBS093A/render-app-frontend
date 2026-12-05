import React, { useEffect, useState } from 'react';
import { Message, errorText } from './ui';

const FILES_PER_PAGE = 20;

/**
 * A paged list of stored files with download links (job outputs, dataset files).
 * `load({ page, limit })` resolves to Page<{ name, url }>; a 404 counts as "no files".
 * `reloadKey` reloads the list when it changes (e.g. after an upload).
 */
export function FileListing({ load, title = 'Files', emptyText = null, reloadKey }) {
    const [page, setPage] = useState(1);
    const [files, setFiles] = useState(null);
    const [error, setError] = useState(null);

    useEffect(() => {
        load({ page, limit: FILES_PER_PAGE }).then(setFiles, (err) =>
            err?.response?.status === 404 ? setFiles({ total_count: 0, items: [] }) : setError(err),
        );
    }, [load, page, reloadKey]);

    if (error) return <Message>{errorText(error)}</Message>;
    if (!files) return null;
    if (files.total_count === 0) return emptyText && <p>{emptyText}</p>;
    const pages = Math.ceil(files.total_count / FILES_PER_PAGE);
    return (
        <>
            <h3>
                {title} ({files.total_count})
            </h3>
            <ul className="output-files">
                {files.items.map((file) => (
                    <li key={file.name}>
                        <a className="link-button" href={file.url} target="_blank" rel="noreferrer">
                            {file.name}
                        </a>
                    </li>
                ))}
            </ul>
            {pages > 1 && (
                <div className="action-buttons">
                    <button className="link-button" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                        Previous
                    </button>
                    <span>
                        {page} / {pages}
                    </span>
                    <button className="link-button" disabled={page >= pages} onClick={() => setPage(page + 1)}>
                        Next
                    </button>
                </div>
            )}
        </>
    );
}
